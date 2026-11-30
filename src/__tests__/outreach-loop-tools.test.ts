import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { describe, expect, test } from "bun:test";
import { ShipmailClient } from "shipmail";

import { messageBatchOutputSchema, sendMessageBatchInputSchema } from "../schemas.js";
import { registerTools } from "../tools.js";

const MESSAGE = {
  object: "message",
  id: "msg_1",
  mailbox_id: "mbx_1",
  thread_id: "thr_1",
  conversation_id: "thd_1",
  source_rfc_message_id: null,
  delivered_rfc_message_id: null,
  client_reference: "lead-1",
  batch_id: "msgb_abc",
  metadata: {},
  headers: [],
  subject: "Hello",
  from_address: "hello@example.com",
  to_addresses: [{ address: "team@example.com" }],
  cc_addresses: null,
  bcc_addresses: null,
  attachments: null,
  source: "api",
  mode: "live",
  status: "queued",
  rule_disposition: null,
  scheduled_at: null,
  created_at: "2026-11-12T10:00:00Z",
  updated_at: "2026-11-12T10:00:00Z",
} as const;

const HELD = {
  object: "held_message",
  status: "held_for_review",
  draft_id: "drf_2",
  mailbox_id: "mbx_1",
  external_recipients: ["b@client.com"],
  client_reference: "lead-2",
  batch_id: "msgb_abc",
} as const;

const REFUSED = {
  object: "error",
  index: 2,
  status: 422,
  error: { type: "validation_error", message: "Invalid email address.", request_id: "req_1" },
} as const;

// A reused client_reference returns the stored message, which may never have gone out.
const SUPPRESSED = {
  ...MESSAGE,
  id: "msg_4",
  client_reference: "lead-4",
  status: "suppressed",
} as const;

type Captured = { url: URL; method: string; headers: Headers; body: unknown };

async function callTool(name: string, args: Record<string, unknown>, response: unknown) {
  const requests: Captured[] = [];
  const fetchImpl: typeof fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit) => {
      requests.push({
        url: new URL(String(input)),
        method: init?.method ?? "GET",
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      });
      return Response.json(response);
    },
    { preconnect: () => undefined },
  );
  const shipmail = new ShipmailClient({
    apiKey: "sk_test",
    baseUrl: "https://shipmail.to/api/v1",
    maxRetries: 0,
    fetch: fetchImpl,
  });
  const server = new McpServer({ name: "test", version: "0.0.0" });
  registerTools(server, shipmail, new Set([name]));
  const client = new Client({ name: "test-client", version: "0.0.0" });
  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  try {
    return { result: await client.callTool({ name, arguments: args }), requests };
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}

const ITEM = { mailbox_id: "mbx_1", to: ["a@example.com"], subject: "Hello", text: "Hi" };

describe("shipmail_send_message_batch", () => {
  test("posts the batch and reports each item", async () => {
    const { result, requests } = await callTool(
      "shipmail_send_message_batch",
      {
        messages: [
          { ...ITEM, client_reference: "lead-1" },
          { ...ITEM, to: ["b@client.com"], client_reference: "lead-2", track_reply: true },
          { ...ITEM, to: ["c@client.com"] },
          { ...ITEM, client_reference: "lead-4" },
        ],
        idempotency_key: "batch-key",
      },
      {
        object: "message_batch",
        batch_id: "msgb_abc",
        data: [MESSAGE, HELD, REFUSED, SUPPRESSED],
      },
    );

    expect(result.isError).toBeFalsy();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.url.pathname).toBe("/api/v1/messages/batch");
    expect(requests[0]?.headers.get("Idempotency-Key")).toBe("batch-key");
    expect(requests[0]?.body).toEqual({
      messages: [
        { ...ITEM, client_reference: "lead-1" },
        { ...ITEM, to: ["b@client.com"], client_reference: "lead-2", track_reply: true },
        { ...ITEM, to: ["c@client.com"] },
        { ...ITEM, client_reference: "lead-4" },
      ],
    });
    const output = messageBatchOutputSchema.parse(result.structuredContent);
    expect(output.batch_id).toBe("msgb_abc");
    expect(output.data).toHaveLength(4);
    expect(output.notice).toBe(
      [
        "Batch msgb_abc:",
        "0: queued, message msg_1",
        "1: not sent, held for review as draft drf_2 in mailbox mbx_1",
        "2: refused (422 validation_error): Invalid email address.",
        "3: suppressed, message msg_4",
      ].join("\n"),
    );
  });

  test("refuses an empty batch, more than 50 items and a per-item idempotency key", () => {
    expect(sendMessageBatchInputSchema.safeParse({ messages: [] }).success).toBe(false);
    expect(
      sendMessageBatchInputSchema.safeParse({ messages: Array.from({ length: 51 }, () => ITEM) })
        .success,
    ).toBe(false);
    expect(
      sendMessageBatchInputSchema.safeParse({ messages: [{ ...ITEM, idempotency_key: "k" }] })
        .success,
    ).toBe(false);
    expect(
      sendMessageBatchInputSchema.safeParse({ messages: [{ ...ITEM, subject: undefined }] })
        .success,
    ).toBe(false);
    expect(sendMessageBatchInputSchema.safeParse({ messages: [ITEM] }).success).toBe(true);
  });
});

describe("batch and reply-state filters", () => {
  test("shipmail_list_threads lists a batch's unanswered threads without a mailbox", async () => {
    const thread = {
      object: "thread",
      id: "thr_1",
      conversation_id: "thd_1",
      mailbox_id: "mbx_1",
      subject: "Hello",
      message_count: 1,
      latest_message: MESSAGE,
      attention_state: "waiting_on_them",
      attention_since: "2026-11-01T09:00:00Z",
      created_at: "2026-11-01T09:00:00Z",
      updated_at: "2026-11-01T09:00:00Z",
    };
    const { result, requests } = await callTool(
      "shipmail_list_threads",
      {
        batch_id: "msgb_abc",
        attention_state: ["waiting_on_them", "follow_up_due"],
        before: "2026-11-08T00:00:00Z",
        after: "2026-10-01T00:00:00+02:00",
      },
      { data: [thread], pagination: { next_cursor: null, has_more: false, limit: 20 } },
    );

    expect(result.isError).toBeFalsy();
    const params = requests[0]?.url.searchParams;
    expect(params?.has("mailbox_id")).toBe(false);
    expect(params?.get("batch_id")).toBe("msgb_abc");
    expect(params?.get("attention_state")).toBe("waiting_on_them,follow_up_due");
    expect(params?.get("before")).toBe("2026-11-08T00:00:00Z");
    expect(params?.get("after")).toBe("2026-10-01T00:00:00+02:00");
    expect(result.structuredContent).toMatchObject({
      data: [{ attention_state: "waiting_on_them" }],
    });
  });

  test("shipmail_list_threads needs mailbox_id or batch_id", async () => {
    const { result, requests } = await callTool("shipmail_list_threads", {}, {});
    expect(result.isError).toBe(true);
    expect(requests).toHaveLength(0);
  });

  test("shipmail_list_messages lists a batch without a mailbox", async () => {
    const { result, requests } = await callTool(
      "shipmail_list_messages",
      { batch_id: "msgb_abc" },
      { data: [MESSAGE], pagination: { next_cursor: null, has_more: false, limit: 20 } },
    );

    expect(result.isError).toBeFalsy();
    expect(requests[0]?.url.searchParams.get("batch_id")).toBe("msgb_abc");
    expect(requests[0]?.url.searchParams.has("mailbox_id")).toBe(false);
  });
});
