import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { expect, test } from "bun:test";
import { ShipmailClient } from "shipmail";

import { registerTools } from "../tools.js";

const DRY_RUN_RESPONSE = {
  dry_run: true,
  results: [
    { email_address: "jane@example.com", outcome: "created" },
    {
      email_address: "alex@gamil.com",
      outcome: "skipped_invalid",
      reason: "typo",
      suggestion: "alex@gmail.com",
    },
    {
      email_address: "jane@example.com",
      outcome: "skipped_invalid",
      reason: "duplicate",
      suggestion: null,
    },
  ],
};

async function callBatchTool(args: Record<string, unknown>) {
  const bodies: unknown[] = [];
  const fetchImpl: typeof fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit) => {
      expect(new URL(String(input)).pathname).toBe("/api/v1/audiences/aud_1/subscribers/batch");
      bodies.push(typeof init?.body === "string" ? JSON.parse(init.body) : null);
      return Response.json(DRY_RUN_RESPONSE);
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
  registerTools(server, shipmail, new Set(["shipmail_add_subscribers_batch"]));
  const client = new Client({ name: "test-client", version: "0.0.0" });
  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  try {
    const tools = await client.listTools();
    const result = await client.callTool({
      name: "shipmail_add_subscribers_batch",
      arguments: args,
    });
    return { tools: tools.tools, result, bodies };
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}

test("shipmail_add_subscribers_batch forwards dry_run and returns reason codes", async () => {
  const { tools, result, bodies } = await callBatchTool({
    audience_id: "aud_1",
    subscribers: [
      { email_address: "jane@example.com" },
      { email_address: "alex@gamil.com" },
      { email_address: "jane@example.com" },
    ],
    dry_run: true,
  });

  expect(tools[0]?.description).toContain("dry_run: true");
  expect(result.isError).toBeFalsy();
  expect(bodies).toEqual([
    {
      subscribers: [
        { email_address: "jane@example.com" },
        { email_address: "alex@gamil.com" },
        { email_address: "jane@example.com" },
      ],
      dry_run: true,
    },
  ]);
  expect(result.structuredContent).toEqual(DRY_RUN_RESPONSE);
});

test("shipmail_add_subscribers_batch leaves dry_run out when the agent does not set it", async () => {
  const { bodies } = await callBatchTool({
    audience_id: "aud_1",
    subscribers: [{ email_address: "jane@example.com" }],
  });
  expect(bodies).toEqual([{ subscribers: [{ email_address: "jane@example.com" }] }]);
});
