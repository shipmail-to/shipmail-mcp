import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { describe, expect, test } from "bun:test";
import { ShipmailClient } from "shipmail";

import { registerTools } from "../tools.js";

type CapturedRequest = { readonly method: string; readonly path: string; readonly body: unknown };

const MAILBOX_ID = "mbx_0123456789abcdefghjkmnpq";
const IMPORT_ID = "imp_0123456789abcdefghjkmnpq";

function mailboxImport(status: string) {
  return {
    object: "import",
    id: IMPORT_ID,
    mailbox_id: MAILBOX_ID,
    kind: "imap",
    provider: "fastmail",
    source_address: "old@fastmail.com",
    status,
    status_detail: null,
    error: null,
    resume_at: null,
    keep_fetching: true,
    last_sync_at: "2026-12-07T10:00:00.000Z",
    counts: {
      found: 10,
      imported: 10,
      undone: 0,
      duplicates_skipped: 0,
      oversize_skipped: 0,
      failed: 0,
      contacts_imported: 0,
    },
    bytes: { total: 100, imported: 100 },
    created_at: "2026-12-01T00:00:00.000Z",
    started_at: "2026-12-01T00:00:01.000Z",
    completed_at: "2026-12-07T10:05:00.000Z",
  };
}

async function buildPair(captured: CapturedRequest[]) {
  const shipmail = new ShipmailClient({
    apiKey: "sm_live_test",
    baseUrl: "https://shipmail.to/api/v1",
    maxRetries: 0,
    fetch: (async (input: string | URL | Request, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const path = new URL(String(input)).pathname;
      captured.push({
        method,
        path,
        body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      });
      if (path.endsWith("/stop")) return Response.json(mailboxImport("completed"));
      return Response.json(mailboxImport("queued"), { status: 201 });
    }) as typeof fetch,
  });
  const server = new McpServer({ name: "test", version: "0.0.0" });
  registerTools(server, shipmail, undefined);
  const client = new Client({ name: "test-client", version: "0.0.0" });
  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return client;
}

describe("keep-fetching MCP tools", () => {
  test("starts an import that keeps fetching, then stops it", async () => {
    const captured: CapturedRequest[] = [];
    const client = await buildPair(captured);

    const created = await client.callTool({
      name: "shipmail_create_mailbox_import",
      arguments: {
        id: MAILBOX_ID,
        provider: "fastmail",
        email: "old@fastmail.com",
        password: "app-password",
        keep_fetching: true,
      },
    });
    const stopped = await client.callTool({
      name: "shipmail_stop_import_sync",
      arguments: { id: MAILBOX_ID, import_id: IMPORT_ID },
    });

    expect(created.isError).toBeFalsy();
    expect(stopped.isError).toBeFalsy();
    expect(captured.map((request) => `${request.method} ${request.path}`)).toEqual([
      `POST /api/v1/mailboxes/${MAILBOX_ID}/imports`,
      `POST /api/v1/mailboxes/${MAILBOX_ID}/imports/${IMPORT_ID}/stop`,
    ]);
    expect(captured[0]?.body).toMatchObject({
      source: { type: "imap", provider: "fastmail", keep_fetching: true },
    });
    expect((stopped.structuredContent as { import?: { status?: string } }).import?.status).toBe(
      "completed",
    );
  });
});
