import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { expect, test } from "bun:test";
import { type DocsSearchResponse, ShipmailClient } from "shipmail";

import { getAllowedMcpToolNames } from "../capabilities.js";
import { registerTools } from "../tools.js";

test("returns documentation links from the public MCP tool", async () => {
  const response: DocsSearchResponse = {
    object: "list",
    data: [
      {
        object: "docs_result",
        title: "Domains",
        heading: "Verify a domain",
        text: "Run a DNS verification check.",
        url: "https://shipmail.to/docs/api/domains#verify-a-domain",
      },
    ],
  };
  const apiClient = new ShipmailClient({
    apiKey: "sm_test_docs",
    maxRetries: 0,
    fetch: Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer sm_test_docs");
        const url = new URL(String(input));
        expect(url.pathname).toBe("/api/v1/docs/search");
        expect(url.searchParams.get("q")).toBe("verify a domain");
        expect(url.searchParams.get("limit")).toBe("3");
        return Response.json(response);
      },
      { preconnect: fetch.preconnect },
    ),
  });
  const server = new McpServer({ name: "shipmail-test", version: "1.0.0" });
  registerTools(server, apiClient, getAllowedMcpToolNames([], "hostedOAuth"));
  const client = new Client({ name: "test-client", version: "1.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

  try {
    const { tools } = await client.listTools();
    expect(tools.find((tool) => tool.name === "shipmail_search_docs")?.annotations).toMatchObject({
      readOnlyHint: true,
      openWorldHint: false,
    });
    const result = await client.callTool({
      name: "shipmail_search_docs",
      arguments: { query: " verify a domain ", limit: 3 },
    });
    expect(result.isError).not.toBe(true);
    expect(result.structuredContent).toEqual(response);

    const invalid = await client.callTool({
      name: "shipmail_search_docs",
      arguments: { query: " ", limit: 11 },
    });
    expect(invalid.isError).toBe(true);
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
});
