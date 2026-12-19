import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { describe, expect, test } from "bun:test";
import { ShipmailClient } from "shipmail";

import { registerTools } from "../tools.js";

type TestFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function createPair(fetchRequest: TestFetch): {
  readonly server: McpServer;
  readonly client: Client;
} {
  const fetch = Object.assign(fetchRequest, { preconnect() {} });
  const shipmail = new ShipmailClient({
    apiKey: "sk_test",
    baseUrl: "https://shipmail.to/api/v1",
    maxRetries: 0,
    fetch,
  });
  const server = new McpServer({ name: "test", version: "0.0.0" });
  registerTools(server, shipmail, new Set(["shipmail_read_mailbox_inbox_attachment"]));
  return { server, client: new Client({ name: "test-client", version: "0.0.0" }) };
}

// Math.ceil(3 MiB * 4 / 3) + 64 KiB, the response cap in tools.ts.
const MAX_RESPONSE_BYTES = 4_259_840;

function serializedSize(result: object): number {
  return Buffer.byteLength(JSON.stringify(result), "utf8");
}

async function readTextAttachment(body: string, name?: string) {
  let requestNumber = 0;
  const { server, client } = createPair(async () => {
    requestNumber += 1;
    return requestNumber === 1
      ? Response.json(inboxMessage("text/plain", Buffer.byteLength(body), name))
      : new Response(body);
  });
  await connect(server, client);
  const result = await client.callTool({
    name: "shipmail_read_mailbox_inbox_attachment",
    arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
  });
  await Promise.all([client.close(), server.close()]);
  return result;
}

const BUDGET_ERROR = "Text attachment exceeds the MCP response budget after JSON encoding";

async function connect(server: McpServer, client: Client): Promise<void> {
  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
}

function inboxMessage(contentType = "image/png", attachmentSize = 4, name = "photo.png") {
  return {
    object: "inbox_message_full",
    id: "eml_123",
    thread_id: "thr_123",
    conversation_id: "thd_123",
    mailbox_id: "mbx_123",
    address: "hello@example.com",
    folder_ids: ["inbox"],
    keywords: {},
    from: [{ name: "Sender", email: "sender@example.com" }],
    to: [{ name: null, email: "hello@example.com" }],
    subject: "Invoice",
    received_at: "2026-08-31T12:00:00.000Z",
    preview: "Attached",
    has_attachment: true,
    size: 250,
    authentication_results: null,
    cc: null,
    reply_to: null,
    message_id: ["invoice@example.com"],
    in_reply_to: null,
    references: null,
    body_values: {},
    text_body: [],
    html_body: [],
    reply_text: null,
    category: "human",
    out_of_office_until: null,
    mentioned_contacts: null,
    verification_code: null,
    security: {
      status: "not_flagged",
      risk_codes: [],
      scanner: "pattern_v1",
      content_sha256: "a".repeat(64),
      review: null,
    },
    attachments: [
      {
        part_id: "part_1",
        blob_id: "blob/123",
        name,
        content_type: contentType,
        size: attachmentSize,
        download_path:
          "/mailboxes/mbx_123/inbox/attachments?message_id=eml_123&blob_id=blob%2F123&name=invoice.pdf",
      },
    ],
  };
}

describe("read inbox attachment", () => {
  test("returns server-resolved attachment bytes as an embedded MCP resource", async () => {
    let requestNumber = 0;
    const { server, client } = createPair(async (input, init) => {
      requestNumber += 1;
      const url = new URL(String(input));
      expect(init?.method).toBe("GET");

      if (requestNumber === 1) {
        expect(url.pathname).toBe("/api/v1/mailboxes/mbx_123/inbox/messages/eml_123");
        return Response.json(inboxMessage());
      }

      expect(url.pathname).toBe("/api/v1/mailboxes/mbx_123/inbox/attachments");
      expect(url.searchParams.get("blob_id")).toBe("blob/123");
      expect(url.searchParams.get("name")).toBe("photo.png");
      return new Response(new Uint8Array([1, 2, 3, 4]));
    });
    await connect(server, client);

    const result = await client.callTool({
      name: "shipmail_read_mailbox_inbox_attachment",
      arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      attachment: {
        object: "inbox_attachment_content",
        mailbox_id: "mbx_123",
        message_id: "eml_123",
        part_id: "part_1",
        blob_id: "blob/123",
        name: "photo.png",
        content_type: "image/png",
        size: 4,
      },
    });
    const embedded = result.content.find((content) => content.type === "resource");
    expect(embedded?.type).toBe("resource");
    if (embedded?.type !== "resource") throw new Error("Expected embedded attachment resource.");
    expect(embedded.resource).toEqual({
      uri: "shipmail://mailboxes/mbx_123/inbox/messages/eml_123/attachments/part_1",
      mimeType: "image/png",
      blob: "AQIDBA==",
    });
    expect(requestNumber).toBe(2);

    await Promise.all([client.close(), server.close()]);
  });

  test("returns CSV attachment text in structured content without a duplicate text block", async () => {
    let requestNumber = 0;
    const { server, client } = createPair(async () => {
      requestNumber += 1;
      return requestNumber === 1
        ? Response.json(inboxMessage("text/csv; charset=utf-8"))
        : new Response("item,amount\nCoffee,2\u0000\u202E\n");
    });
    await connect(server, client);

    const result = await client.callTool({
      name: "shipmail_read_mailbox_inbox_attachment",
      arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({
      attachment: {
        object: "inbox_attachment_content",
        content_type: "text/csv; charset=utf-8",
        size: 25,
        text: "item,amount\nCoffee,2\n",
      },
    });
    expect(result.content).toHaveLength(1);
    expect(result.content).not.toContainEqual({ type: "text", text: "item,amount\nCoffee,2\n" });
    expect(result.content.some((content) => content.type === "resource")).toBe(false);
    expect(requestNumber).toBe(2);

    await Promise.all([client.close(), server.close()]);
  });

  test("decodes a quoted windows-1252 charset on a mixed-case text media type", async () => {
    let requestNumber = 0;
    const { server, client } = createPair(async () => {
      requestNumber += 1;
      return requestNumber === 1
        ? Response.json(inboxMessage('Text/Csv; charset="windows-1252"', 10))
        : new Response(
            new Uint8Array([0x69, 0x74, 0x65, 0x6d, 0x0a, 0x63, 0x61, 0x66, 0xe9, 0x0a]),
          );
    });
    await connect(server, client);

    const result = await client.callTool({
      name: "shipmail_read_mailbox_inbox_attachment",
      arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ attachment: { text: "item\ncafé\n" } });
    expect(result.content.some((content) => content.type === "resource")).toBe(false);

    await Promise.all([client.close(), server.close()]);
  });

  test("preserves an empty text attachment as empty structured text", async () => {
    let requestNumber = 0;
    const { server, client } = createPair(async () => {
      requestNumber += 1;
      return requestNumber === 1
        ? Response.json(inboxMessage("text/plain", 0))
        : new Response(new Uint8Array());
    });
    await connect(server, client);

    const result = await client.callTool({
      name: "shipmail_read_mailbox_inbox_attachment",
      arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ attachment: { text: "" } });
    expect(result.content.some((content) => content.type === "resource")).toBe(false);

    await Promise.all([client.close(), server.close()]);
  });

  test("returns text attachments longer than the default string limit untruncated", async () => {
    const csv = `id,value\n${"1,abcdefgh\n".repeat(5_000)}`;
    let requestNumber = 0;
    const { server, client } = createPair(async () => {
      requestNumber += 1;
      return requestNumber === 1
        ? Response.json(inboxMessage("text/csv", csv.length))
        : new Response(csv);
    });
    await connect(server, client);

    const result = await client.callTool({
      name: "shipmail_read_mailbox_inbox_attachment",
      arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ attachment: { text: csv } });

    await Promise.all([client.close(), server.close()]);
  });

  test("preserves text bytes as a binary resource when their charset cannot be decoded", async () => {
    let requestNumber = 0;
    const { server, client } = createPair(async () => {
      requestNumber += 1;
      return requestNumber === 1
        ? Response.json(inboxMessage("text/csv; charset=x-unsupported"))
        : new Response(new Uint8Array([0xff, 0xfe]));
    });
    await connect(server, client);

    const result = await client.callTool({
      name: "shipmail_read_mailbox_inbox_attachment",
      arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
    });

    const embedded = result.content.find((content) => content.type === "resource");
    if (embedded?.type !== "resource")
      throw new Error("Expected embedded binary attachment resource.");
    if (!("blob" in embedded.resource)) throw new Error("Expected binary attachment bytes.");
    expect(embedded.resource.mimeType).toBe("application/octet-stream");
    expect(embedded.resource.blob).toBe("//4=");
    expect(result.content.some((content) => content.type === "text" && content.text === "��")).toBe(
      false,
    );

    await Promise.all([client.close(), server.close()]);
  });

  test("returns plain text just under the serialized response cap whole", async () => {
    const body = "a".repeat(2_125_000);
    const result = await readTextAttachment(body);

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ attachment: { text: body } });
    const size = serializedSize({
      content: result.content,
      structuredContent: result.structuredContent,
    });
    expect(size).toBeLessThanOrEqual(MAX_RESPONSE_BYTES);
    expect(size).toBeGreaterThan(MAX_RESPONSE_BYTES - 16_384);
  });

  test("rejects plain text whose doubled encoding exceeds the response cap", async () => {
    const body = "a".repeat(2_140_000);
    // The text appears in content and structuredContent, so its full result is over the cap.
    expect(serializedSize({ a: body, b: body })).toBeGreaterThan(MAX_RESPONSE_BYTES);
    const result = await readTextAttachment(body);

    expect(result.isError).toBe(true);
    expect(result.content).toContainEqual({
      type: "text",
      text: expect.stringContaining(BUDGET_ERROR),
    });
  });

  test("rejects escape-heavy text that passes a single-encoding size check", async () => {
    const body = '"'.repeat(1_100_000);
    expect(serializedSize([body])).toBeLessThan(MAX_RESPONSE_BYTES);
    const result = await readTextAttachment(body);

    expect(result.isError).toBe(true);
    expect(result.content).toContainEqual({
      type: "text",
      text: expect.stringContaining(BUDGET_ERROR),
    });
  });

  test("keeps the default string limit on attachment metadata", async () => {
    const result = await readTextAttachment("hello", "n".repeat(20_000));

    expect(result.isError).toBeFalsy();
    const structured = result.structuredContent;
    if (
      typeof structured !== "object" ||
      structured === null ||
      !("attachment" in structured) ||
      typeof structured.attachment !== "object" ||
      structured.attachment === null ||
      !("name" in structured.attachment) ||
      typeof structured.attachment.name !== "string"
    ) {
      throw new Error("Expected an attachment name.");
    }
    expect(structured.attachment.name).toHaveLength(16_384);
    expect(structured.attachment.name.endsWith("[truncated]")).toBe(true);
    expect(structured).toMatchObject({ attachment: { text: "hello" } });
  });

  describe("PDF and Office files", () => {
    const attachmentText = {
      object: "inbox_attachment_text",
      mailbox_id: "mbx_123",
      message_id: "eml_123",
      blob_id: "blob/123",
      format: "pdf",
      text: "Invoice 2026-114\nTotal due: 1,250.00 EUR",
      truncated: false,
    };

    async function readAttachment(
      message: ReturnType<typeof inboxMessage>,
      respond: (url: URL) => Response,
    ) {
      const paths: string[] = [];
      const { server, client } = createPair(async (input) => {
        const url = new URL(String(input));
        paths.push(url.pathname.replace("/api/v1/mailboxes/mbx_123/inbox/", ""));
        return paths.length === 1 ? Response.json(message) : respond(url);
      });
      await connect(server, client);
      const result = await client.callTool({
        name: "shipmail_read_mailbox_inbox_attachment",
        arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
      });
      await Promise.all([client.close(), server.close()]);
      return { result, paths };
    }

    test("returns the text of a PDF above the 3 MB file limit, without downloading it", async () => {
      const size = 5 * 1024 * 1024;
      const { result, paths } = await readAttachment(
        inboxMessage("application/pdf", size, "invoice.pdf"),
        (url) => {
          expect(url.searchParams.get("blob_id")).toBe("blob/123");
          expect(url.searchParams.get("message_id")).toBe("eml_123");
          return Response.json(attachmentText);
        },
      );

      expect(result.isError).toBeFalsy();
      expect(paths).toEqual(["messages/eml_123", "attachments/text"]);
      expect(result.structuredContent).toEqual({
        attachment: {
          object: "inbox_attachment_content",
          mailbox_id: "mbx_123",
          message_id: "eml_123",
          part_id: "part_1",
          blob_id: "blob/123",
          name: "invoice.pdf",
          content_type: "application/pdf",
          size,
          text: attachmentText.text,
        },
      });
      expect(result.content).toHaveLength(1);
    });

    test("reads an Office file sent as application/octet-stream by its name, and marks cut text", async () => {
      const { result } = await readAttachment(
        inboxMessage("application/octet-stream", 4, "Report.DOCX"),
        () => Response.json({ ...attachmentText, format: "docx", truncated: true }),
      );

      expect(result.structuredContent).toMatchObject({
        attachment: { text: attachmentText.text, text_truncated: true },
      });
    });

    test("tries a file of unknown type that has no extension", async () => {
      const { result, paths } = await readAttachment(
        inboxMessage("application/octet-stream", 5 * 1024 * 1024, "invoice"),
        () => Response.json(attachmentText),
      );

      expect(paths).toEqual(["messages/eml_123", "attachments/text"]);
      expect(result.structuredContent).toMatchObject({ attachment: { text: attachmentText.text } });
    });

    for (const [name, respond] of [
      ["a scan with no text layer", () => Response.json({ ...attachmentText, text: "" })],
      // The API cuts text at 100,000 characters; a text file stays whole as a file.
      [
        "a file the API reads as plain text",
        () => Response.json({ ...attachmentText, format: "text" }),
      ],
      [
        "a file Shipmail cannot read",
        () =>
          Response.json(
            {
              error: { type: "validation_error", message: "This PDF is protected by a password." },
            },
            { status: 422 },
          ),
      ],
    ] as const) {
      test(`returns ${name} as a file`, async () => {
        const { result, paths } = await readAttachment(
          inboxMessage("application/pdf", 4, "scan.pdf"),
          (url) =>
            url.pathname.endsWith("/text") ? respond() : new Response(new Uint8Array([1, 2, 3, 4])),
        );

        expect(result.isError).toBeFalsy();
        expect(paths).toEqual(["messages/eml_123", "attachments/text", "attachments"]);
        expect(result.structuredContent).not.toHaveProperty("attachment.text");
        expect(result.content[1]).toMatchObject({
          type: "resource",
          resource: { mimeType: "application/pdf", blob: "AQIDBA==" },
        });
      });
    }

    test("does not hide a failure that is not about the file", async () => {
      const { result, paths } = await readAttachment(
        inboxMessage("application/pdf", 4, "invoice.pdf"),
        () =>
          Response.json(
            {
              error: {
                type: "authorization_error",
                message: "This attachment is held for security review.",
              },
            },
            { status: 403 },
          ),
      );

      expect(result.isError).toBe(true);
      expect(paths).toEqual(["messages/eml_123", "attachments/text"]);
    });
  });

  test("rejects a part that is not attached to the selected message", async () => {
    let requestNumber = 0;
    const { server, client } = createPair(async () => {
      requestNumber += 1;
      return Response.json(inboxMessage());
    });
    await connect(server, client);

    const result = await client.callTool({
      name: "shipmail_read_mailbox_inbox_attachment",
      arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_missing" },
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]).toMatchObject({
      type: "text",
      text: expect.stringContaining("Attachment part part_missing was not found"),
    });
    expect(requestNumber).toBe(1);

    await Promise.all([client.close(), server.close()]);
  });

  test("falls back to a safe media type when attachment metadata is malformed", async () => {
    let requestNumber = 0;
    const { server, client } = createPair(async () => {
      requestNumber += 1;
      return requestNumber === 1
        ? Response.json(inboxMessage("text/html\r\nX-Injected: yes"))
        : new Response(new Uint8Array([60, 112, 62, 120]));
    });
    await connect(server, client);

    const result = await client.callTool({
      name: "shipmail_read_mailbox_inbox_attachment",
      arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
    });

    const embedded = result.content.find((content) => content.type === "resource");
    if (embedded?.type !== "resource") throw new Error("Expected embedded attachment resource.");
    expect(embedded.resource.mimeType).toBe("application/octet-stream");

    await Promise.all([client.close(), server.close()]);
  });

  test("rejects attachments above the MCP response budget", async () => {
    let requestNumber = 0;
    const { server, client } = createPair(async () => {
      requestNumber += 1;
      return Response.json(inboxMessage("image/png", 3 * 1024 * 1024 + 1));
    });
    await connect(server, client);

    const result = await client.callTool({
      name: "shipmail_read_mailbox_inbox_attachment",
      arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]).toMatchObject({
      type: "text",
      text: expect.stringContaining("Attachment exceeds the MCP read limit of 3 MB"),
    });
    expect(requestNumber).toBe(1);

    await Promise.all([client.close(), server.close()]);
  });

  test("limits high-bandwidth attachment reads per session", async () => {
    let requestNumber = 0;
    const { server, client } = createPair(async () => {
      requestNumber += 1;
      return requestNumber % 2 === 1
        ? Response.json(inboxMessage())
        : new Response(new Uint8Array([1, 2, 3, 4]));
    });
    await connect(server, client);

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const result = await client.callTool({
        name: "shipmail_read_mailbox_inbox_attachment",
        arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
      });
      expect(result.isError).toBeFalsy();
    }

    const limited = await client.callTool({
      name: "shipmail_read_mailbox_inbox_attachment",
      arguments: { id: "mbx_123", message_id: "eml_123", part_id: "part_1" },
    });

    expect(limited.isError).toBe(true);
    expect(limited.content[0]).toMatchObject({
      type: "text",
      text: expect.stringContaining("max 10 per session"),
    });
    expect(requestNumber).toBe(20);

    await Promise.all([client.close(), server.close()]);
  });
});
