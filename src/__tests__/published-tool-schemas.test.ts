import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import Ajv2020 from "ajv/dist/2020";
import { beforeAll, describe, expect, test } from "bun:test";
import type { z } from "zod/v4";

import { MCP_TOOL_NAMES } from "../capabilities.js";
import {
  createMailboxRuleInputSchema,
  createNewsletterFromChangelogInputSchema,
  createSegmentInputSchema,
  sendMessageBatchInputSchema,
  updateSegmentInputSchema,
} from "../schemas.js";
import { createShipmailMcpServer } from "../server.js";

const ajv = new Ajv2020({ strict: false, validateFormats: false });
const publishedSchemas = new Map<string, Record<string, unknown>>();
const publishedTexts = new Map<string, string>();

beforeAll(async () => {
  const server = createShipmailMcpServer(
    { apiKey: "sm_test_published_schemas", baseUrl: "https://shipmail.to/api/v1" },
    new Set(MCP_TOOL_NAMES),
  );
  const client = new Client({ name: "published-tool-schemas", version: "0.0.0" });
  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  for (const tool of (await client.listTools()).tools) {
    publishedSchemas.set(tool.name, tool.inputSchema);
    publishedTexts.set(tool.name, JSON.stringify(tool));
  }
  await Promise.all([client.close(), server.close()]);
});

function publishedErrors(toolName: string, input: unknown) {
  const schema = publishedSchemas.get(toolName);
  if (!schema) throw new Error(`${toolName} is not listed.`);
  const validate = ajv.compile(schema);
  return validate(input) ? null : validate.errors;
}

const segmentDefinition = {
  match: "all",
  rules: [{ kind: "merge_field", field: "plan", operator: "is_set" }],
};

const cases: { tool: string; schema: z.ZodType; input: Record<string, unknown> }[] = [
  {
    tool: "shipmail_create_newsletter_from_changelog",
    schema: createNewsletterFromChangelogInputSchema,
    input: {
      audience_id: "aud_1",
      sender_identity_id: "sid_1",
      name: "June release",
      subject: "What shipped in June",
      entries: [
        {
          title: "Faster search",
          media: [{ kind: "image", url: "https://example.com/search.png", alt: "Search results" }],
        },
      ],
    },
  },
  {
    tool: "shipmail_create_audience_segment",
    schema: createSegmentInputSchema,
    input: { audience_id: "aud_1", name: "Has a plan", definition: segmentDefinition },
  },
  {
    tool: "shipmail_update_audience_segment",
    schema: updateSegmentInputSchema,
    input: { audience_id: "aud_1", segment_id: "nwsseg_1", definition: segmentDefinition },
  },
  {
    tool: "shipmail_create_mailbox_rule",
    schema: createMailboxRuleInputSchema,
    input: {
      id: "mbx_1",
      name: "Receipts",
      conditions: [{ type: "from_contains", value: "receipts@" }],
      actions: [{ type: "move", target: { kind: "system", role: "archive" } }],
    },
  },
  {
    tool: "shipmail_send_message_batch",
    schema: sendMessageBatchInputSchema,
    input: {
      messages: [
        {
          mailbox_id: "mbx_1",
          to: [{ address: "ana@example.com", name: "Ana" }],
          subject: "Sign in",
          text: "Your code is 004200.",
          verification_code: { code: "004200", origin: "https://app.example.com" },
        },
      ],
    },
  },
];

describe("published tool schemas", () => {
  for (const { tool, schema, input } of cases) {
    test(`${tool} accepts an input that Zod accepts`, () => {
      expect(schema.safeParse(input).error).toBeUndefined();
      expect(publishedErrors(tool, input)).toBeNull();
    });
  }

  test("a move target keeps its kind and a batch recipient keeps its address", () => {
    expect(
      publishedErrors("shipmail_create_mailbox_rule", {
        ...cases[3]?.input,
        actions: [{ type: "move", target: { role: "archive" } }],
      }),
    ).not.toBeNull();
    const batch = cases[4]?.input;
    expect(
      publishedErrors("shipmail_send_message_batch", {
        messages: [{ mailbox_id: "mbx_1", to: [{ email: "ana@example.com" }], subject: "Hi" }],
      }),
    ).not.toBeNull();
    expect(publishedErrors("shipmail_send_message_batch", batch)).toBeNull();
  });

  // Each fact keeps a model from a call that fails or does more than the user asked.
  const facts: [tool: string, fact: string][] = [
    ["shipmail_release_mailbox_inbox_message_security", "the reviewer inspected"],
    ["shipmail_delete_mailbox_folder", "Also deletes its subfolders"],
    ["shipmail_update_webhook", "Replaces the list. null or [] clears it"],
    ["shipmail_update_webhook", "Replaces the list; null or [] allows all"],
    ["shipmail_update_webhook", "no wildcards"],
    ["shipmail_create_event_queue", "these domains and their mailboxes"],
    ["shipmail_reply_to_thread", "a recipient is outside the organization's domains"],
    ["shipmail_reply_to_inbox_message", "omit to keep its tracking"],
    ["shipmail_list_threads", "it finds tracked conversations only"],
    ["shipmail_send_message", "arrives after scheduling and is ingested before dispatch"],
    ["shipmail_list_suppressions", "MCP sends included"],
    ["shipmail_update_newsletter", "the audience needs its website or its feed on"],
    ["shipmail_update_newsletter", "A website issue is always listed"],
    ["shipmail_update_newsletter", "as a reader in no segment sees it"],
    ["shipmail_update_newsletter", "Markdown that replaces blocks and body_html"],
    ["shipmail_update_newsletter", "Percent of subscribers each subject goes to"],
    ["shipmail_update_newsletter", "1 to 40 characters, each with a letter or digit"],
    ["shipmail_update_welcome_step", "Welcome emails take channel only"],
    ["shipmail_update_welcome_step", "Markdown that replaces blocks"],
    ["shipmail_update_welcome_step", "Turns on track_engagement for earlier steps"],
    ["shipmail_update_newsletter_flow_email", "Markdown that replaces blocks"],
    ["shipmail_update_audience", "include every language to keep"],
    ["shipmail_update_newsletter_sender_identity", "false removes it as the default"],
    ["shipmail_update_booking_page", "Replaces every override"],
    ["shipmail_update_booking_page", "must include duration_minutes"],
    ["shipmail_update_booking_page", "saved or supplied follow_up_message"],
    ["shipmail_update_booking_link", "Replaces every range"],
    ["shipmail_update_booking_link", "ends within 90 days"],
    ["shipmail_update_calendar_event", "series id from a list without expand"],
    ["shipmail_delete_calendar_event", "series id from a list without expand"],
    ["shipmail_create_inbox_reply_draft", "h1 becomes h2"],
    ["shipmail_move_inbox_message", "not a msg_ ID"],
  ];

  test.each(facts)("%s states: %s", (tool, fact) => {
    expect(publishedTexts.get(tool)).toContain(fact);
  });

  test("no published schema uses oneOf", () => {
    const listed = [...publishedSchemas].filter(([, schema]) =>
      JSON.stringify(schema).includes('"oneOf"'),
    );
    expect(listed.map(([name]) => name)).toEqual([]);
  });
});
