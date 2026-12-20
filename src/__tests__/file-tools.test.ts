import { createHash } from "node:crypto";

import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { describe, expect, test } from "bun:test";
import { ShipmailClient } from "shipmail";

import { getMcpCapability } from "../capabilities.js";
import {
  fileItemSchema,
  isStrictBase64,
  listFilesInputSchema,
  MCP_FILE_UPLOAD_MAX_BYTES,
  updateFileInputSchema,
  uploadFileInputSchema,
} from "../schemas.js";
import { registerTools } from "../tools.js";

type Sent = {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: BodyInit | null | undefined;
};

const ITEM = {
  object: "file_item",
  id: "dri_file0000001",
  kind: "file",
  name: "notes.txt",
  parent_id: null,
  status: "ready",
  size_bytes: 5,
  content_type: "text/plain",
  child_count: null,
  created_at: "2026-12-07T10:00:00.000Z",
  updated_at: "2026-12-07T10:00:00.000Z",
  trashed_at: null,
  updated_by: { user_id: "user_1", name: "Ada" },
} as const;

async function connect(
  answer: (url: string, method: string) => Response,
  organizations: readonly { readonly id: string; readonly name: string }[] = [],
): Promise<{
  readonly client: Client;
  readonly sent: Sent[];
}> {
  const sent: Sent[] = [];
  const shipmail = new ShipmailClient({
    apiKey: "sm_test",
    baseUrl: "https://shipmail.to/api/v1",
    maxRetries: 0,
    fetch: (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      sent.push({ url, method, headers: new Headers(init?.headers), body: init?.body });
      return answer(url, method);
    }) as typeof fetch,
  });
  const server = new McpServer({ name: "test", version: "0.0.0" });
  registerTools(server, shipmail, undefined, organizations);
  const client = new Client({ name: "test-client", version: "0.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  return { client, sent };
}

describe("Drive MCP tools", () => {
  test("list, get, folder, update and trash call the Team files API", async () => {
    const { client, sent } = await connect((url) =>
      url.includes("/files?")
        ? Response.json({
            data: [ITEM],
            pagination: { next_cursor: null, has_more: false, limit: 25 },
          })
        : Response.json(ITEM),
    );
    const list = await client.callTool({
      name: "shipmail_list_files",
      arguments: { folder_id: "dri_folder000001" },
    });
    expect(list.structuredContent).toMatchObject({ data: [ITEM] });
    await client.callTool({ name: "shipmail_get_file", arguments: { id: ITEM.id } });
    const tools = await client.listTools();
    const create = tools.tools.find((tool) => tool.name === "shipmail_create_file_folder");
    expect(create?.annotations?.idempotentHint).toBe(false);
    expect(create?.description).toContain("same idempotency_key");
    const folder = await client.callTool({
      name: "shipmail_create_file_folder",
      arguments: { name: "Q1", idempotency_key: "folder-1" },
    });
    expect(folder.structuredContent).toEqual({ file: ITEM });
    await client.callTool({
      name: "shipmail_update_file",
      arguments: { id: ITEM.id, parent_id: null },
    });
    await client.callTool({ name: "shipmail_trash_file", arguments: { id: ITEM.id } });
    expect(sent.map(({ method, url, body }) => [method, url, body ?? null])).toEqual([
      ["GET", "https://shipmail.to/api/v1/files?folder_id=dri_folder000001&limit=25", null],
      ["GET", `https://shipmail.to/api/v1/files/${ITEM.id}`, null],
      ["POST", "https://shipmail.to/api/v1/files/folders", '{"name":"Q1"}'],
      ["PATCH", `https://shipmail.to/api/v1/files/${ITEM.id}`, '{"parent_id":null}'],
      ["DELETE", `https://shipmail.to/api/v1/files/${ITEM.id}`, null],
    ]);
    expect(sent[2]?.headers.get("idempotency-key")).toBe("folder-1");
  });

  test("returns the download URL as JSON", async () => {
    const download = {
      object: "file_download",
      url: "https://storage.test/o?sig=1",
      expires_at: "2026-12-07T10:05:00.000Z",
    };
    const { client, sent } = await connect(() => Response.json(download));
    const result = await client.callTool({
      name: "shipmail_get_file_download_url",
      arguments: { id: ITEM.id },
    });
    expect(result.structuredContent).toEqual({ download });
    expect(sent[0]?.headers.get("accept")).toBe("application/json");
  });

  test("uploads base64 content part by part", async () => {
    const { client, sent } = await connect((url) => {
      if (url.startsWith("https://storage.test")) return new Response(null, { status: 200 });
      if (url.endsWith("/files/uploads")) {
        return Response.json({
          object: "file_upload",
          id: ITEM.id,
          item: { ...ITEM, status: "pending" },
          part_size_bytes: 33_554_432,
          part_count: 1,
          expires_at: "2026-12-07T16:00:00.000Z",
        });
      }
      if (url.endsWith("/parts")) {
        return Response.json({
          object: "file_upload_part",
          part_number: 1,
          method: "PUT",
          url: "https://storage.test/part/1",
          size_bytes: 5,
          headers: { "Content-MD5": createHash("md5").update("hello").digest("base64") },
        });
      }
      return Response.json(ITEM);
    });
    const result = await client.callTool({
      name: "shipmail_upload_file",
      arguments: {
        name: "notes.txt",
        content_base64: Buffer.from("hello").toString("base64"),
        content_type: "text/plain",
      },
    });
    expect(result.structuredContent).toEqual({ file: ITEM });
    expect(sent.map(({ method, url }) => `${method} ${url}`)).toEqual([
      "POST https://shipmail.to/api/v1/files/uploads",
      `POST https://shipmail.to/api/v1/files/uploads/${ITEM.id}/parts`,
      "PUT https://storage.test/part/1",
      `POST https://shipmail.to/api/v1/files/uploads/${ITEM.id}/complete`,
    ]);
    // A replayed start would return an upload that a failed attempt already cancelled.
    expect(sent[0]?.headers.get("idempotency-key")).toBeNull();
    expect(sent[1]?.headers.get("idempotency-key")).toBeNull();
    expect(sent[2]?.headers.get("authorization")).toBeNull();
  });

  test("refuses truncated base64 before anything is sent", async () => {
    const { client, sent } = await connect(() => Response.json(ITEM));
    const result = await client.callTool({
      name: "shipmail_upload_file",
      arguments: { name: "notes.txt", content_base64: "aGVsbG8gY" },
    });
    expect(result.isError).toBe(true);
    expect(sent).toEqual([]);
  });

  test("sends only the fields each route takes on a connection with several organizations", async () => {
    const { client, sent } = await connect(
      () => Response.json(ITEM),
      [
        { id: "org_a", name: "A" },
        { id: "org_b", name: "B" },
      ],
    );
    await client.callTool({
      name: "shipmail_create_file_folder",
      arguments: { name: "Q1", parent_id: "dri_folder000001", organization_id: "org_a" },
    });
    await client.callTool({
      name: "shipmail_update_file",
      arguments: { id: ITEM.id, name: "Q2", organization_id: "org_a" },
    });
    expect(sent.map(({ body }) => body)).toEqual([
      '{"name":"Q1","parent_id":"dri_folder000001"}',
      '{"name":"Q2"}',
    ]);
  });
});

describe("Drive MCP schemas", () => {
  test("ids are dri_ ids and a patch names something to change", () => {
    expect(listFilesInputSchema.safeParse({ folder_id: "mbx_1" }).success).toBe(false);
    expect(updateFileInputSchema.safeParse({ id: ITEM.id }).success).toBe(false);
    expect(updateFileInputSchema.safeParse({ id: ITEM.id, name: "a.txt" }).success).toBe(true);
    expect(fileItemSchema.parse(ITEM)).toEqual(ITEM);
  });

  test("an upload holds at most 2 MB, so the call fits both transports", () => {
    const largest = Buffer.alloc(MCP_FILE_UPLOAD_MAX_BYTES).toString("base64");
    const call = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "shipmail_upload_file", arguments: { name: "a", content_base64: largest } },
    });
    // The HTTP transport's 4 MiB body limit and the stdio transport's 10 MiB buffer, with room.
    expect(Buffer.byteLength(call)).toBeLessThan(3.5 * 1024 * 1024);
    const accepts = (bytes: number): boolean =>
      uploadFileInputSchema.safeParse({
        name: "a",
        content_base64: Buffer.alloc(bytes).toString("base64"),
      }).success;
    expect(accepts(MCP_FILE_UPLOAD_MAX_BYTES)).toBe(true);
    expect(accepts(MCP_FILE_UPLOAD_MAX_BYTES + 1)).toBe(false);
    expect(accepts(MCP_FILE_UPLOAD_MAX_BYTES + 2)).toBe(false);
  });

  test("content is complete, padded standard base64", () => {
    expect(isStrictBase64("aGk=")).toBe(true);
    expect(isStrictBase64("")).toBe(true);
    expect(isStrictBase64("aGVsbG8gY")).toBe(false);
    expect(isStrictBase64("aGk")).toBe(false);
    expect(isStrictBase64("aGl=")).toBe(false);
    expect(isStrictBase64("a b=")).toBe(false);
    expect(isStrictBase64("aGk-")).toBe(false);
    expect(isStrictBase64("aG==k===")).toBe(false);
    expect(uploadFileInputSchema.safeParse({ name: "a", content_base64: "aGk" }).success).toBe(
      false,
    );
    expect(
      uploadFileInputSchema.safeParse({ name: "a", content_base64: "aGk=", idempotency_key: "k" })
        .success,
    ).toBe(false);
  });

  test("the tools need the files scopes and are open to members", () => {
    expect(getMcpCapability("shipmail_list_files")).toMatchObject({
      requiredScope: "files:read",
      permissionGroup: "files",
      allowedRoles: ["owner", "member"],
      effect: "read",
    });
    expect(getMcpCapability("shipmail_trash_file")).toMatchObject({
      requiredScope: "files:write",
      effect: "destructive",
    });
    expect(getMcpCapability("shipmail_upload_file")).toMatchObject({ effect: "local_write" });
  });
});
