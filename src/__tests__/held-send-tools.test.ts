import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { describe, expect, test } from "bun:test";
import { ShipmailClient } from "shipmail";

import { sendResultOutputSchema } from "../schemas.js";
import { registerTools } from "../tools.js";

const HELD = {
  object: "held_message" as const,
  status: "held_for_review" as const,
  draft_id: "drf_1",
  mailbox_id: "mbx_1",
  external_recipients: ["a@client.com", "b@client.com"],
};

const MESSAGE = {
  object: "message",
  id: "msg_1",
  mailbox_id: "mbx_1",
  thread_id: "thr_1",
  conversation_id: "thd_1",
  source_rfc_message_id: null,
  delivered_rfc_message_id: null,
  client_reference: null,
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

async function callTool(
  name: string,
  args: Record<string, unknown>,
  response: unknown,
  status: number,
) {
  const fetchImpl: typeof fetch = Object.assign(async () => Response.json(response, { status }), {
    preconnect: () => undefined,
  });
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
    return await client.callTool({ name, arguments: args });
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}

function resultText(result: Awaited<ReturnType<typeof callTool>>): string {
  const first = Array.isArray(result.content) ? result.content[0] : undefined;
  return typeof first === "object" && first !== null && "text" in first ? String(first.text) : "";
}

const SEND_TOOLS = [
  [
    "shipmail_send_message",
    { mailbox_id: "mbx_1", to: ["a@client.com"], subject: "Hello", text: "Hi" },
  ],
  ["shipmail_reply_to_message", { id: "msg_9", to: ["a@client.com"], text: "Thanks" }],
  [
    "shipmail_reply_to_thread",
    { id: "thd_9", mailbox_id: "mbx_1", to: ["a@client.com"], text: "Thanks" },
  ],
] as const;

describe("held sends", () => {
  test.each(SEND_TOOLS)("%s says a held email was not sent", async (name, args) => {
    const result = await callTool(name, args, HELD, 202);

    expect(result.isError).toBeFalsy();
    expect(sendResultOutputSchema.parse(result.structuredContent)).toEqual({
      notice:
        "Not sent: held for review as draft drf_1 in mailbox mbx_1. Outside recipients: a@client.com, b@client.com. A person must review and send it from Shipmail.",
      held_message: HELD,
    });
    expect(resultText(result)).toContain("Not sent: held for review as draft drf_1");
  });

  test.each(SEND_TOOLS)("%s returns a sent message as before", async (name, args) => {
    const result = await callTool(name, args, MESSAGE, 201);

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({ message: MESSAGE });
  });

  test.each(SEND_TOOLS)("%s describes the review hold", async (name) => {
    const shipmail = new ShipmailClient({ apiKey: "sk_test", maxRetries: 0 });
    const server = new McpServer({ name: "test", version: "0.0.0" });
    registerTools(server, shipmail, new Set([name]));
    const client = new Client({ name: "test-client", version: "0.0.0" });
    const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    try {
      const { tools } = await client.listTools();
      const description = tools.find((tool) => tool.name === name)?.description ?? "";
      expect(description).toContain("holds email to outside addresses for review");
      expect(description).toContain("held_message");
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });

  test("a refused outside send names its code", async () => {
    const result = await callTool(
      "shipmail_send_message",
      SEND_TOOLS[0][1],
      {
        error: {
          type: "authorization_error",
          code: "external_send_requires_review",
          message:
            "This API key holds email to outside addresses for review. Save it as a draft and a person can send it from Shipmail.",
          request_id: "req_1",
        },
      },
      403,
    );

    expect(result.isError).toBe(true);
    expect(resultText(result)).toContain("code=external_send_requires_review");
  });
});
