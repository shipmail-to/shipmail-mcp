import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { describe, expect, spyOn, test } from "bun:test";
import { type CapabilitiesResponse, ShipmailClient } from "shipmail";

import { MCP_CAPABILITY_VERSION, MCP_TOOL_NAMES } from "../capabilities.js";
import { createShipmailMcpServer } from "../server.js";
import { resolveAllowedTools } from "../startup.js";

function capabilitiesResponse(
  capabilityVersion: string,
  allowedMcpTools: readonly string[],
): CapabilitiesResponse {
  return {
    capability_version: capabilityVersion,
    scopes: [],
    constraints: {
      mailbox_ids: null,
      domain_ids: null,
      audience_ids: null,
      resource_semantics: "legacy-intersection",
      hold_external_sends: false,
    },
    allowed_mcp_tools: allowedMcpTools,
    aliases: { used: 0, limit: null },
    organization: {
      default_timezone: null,
      ai: { models_enabled: true, automatic_send_enabled: false },
    },
    limits: {
      mailboxes: { used: 0, limit: null },
      monthly_sends: { used: 0, limit: null, resets_at: "2027-01-01T00:00:00.000Z" },
      daily_recipients: {
        used: 0,
        limit: null,
        resets_at: "2026-12-08T00:00:00.000Z",
        throttled: false,
      },
    },
  };
}

function clientWithResponse(response: CapabilitiesResponse): ShipmailClient {
  return new ShipmailClient({
    apiKey: "sm_test",
    baseUrl: "https://shipmail.to/api/v1",
    maxRetries: 0,
    fetch: Object.assign(async () => Response.json(response), {
      preconnect(_url: string | URL): void {},
    }),
  });
}

describe("MCP startup capability discovery", () => {
  test("keeps capability filtering and missing-tool warnings unchanged on success", async () => {
    const warnings: string[] = [];
    const client = clientWithResponse(
      capabilitiesResponse(MCP_CAPABILITY_VERSION, [
        "shipmail_status",
        "shipmail_list_domains",
        "shipmail_future_tool",
      ]),
    );

    const allowedTools = await resolveAllowedTools(client, (warning) => warnings.push(warning));

    expect([...allowedTools]).toEqual(["shipmail_status", "shipmail_list_domains"]);
    expect(warnings).toEqual([
      "Shipmail allows tools not implemented by this shipmail-mcp version: shipmail_future_tool. Upgrade to use them.",
    ]);
  });

  test("starts with every local tool and warns when capabilities cannot be fetched", async () => {
    const failingClient = new ShipmailClient({
      apiKey: "invalid",
      baseUrl: "https://shipmail.to/api/v1",
      maxRetries: 0,
      fetch: Object.assign(
        async (): Promise<Response> => {
          throw new Error("Invalid or expired\nAPI key");
        },
        { preconnect(_url: string | URL): void {} },
      ),
    });
    const stderrWrite = spyOn(process.stderr, "write").mockImplementation(() => true);
    try {
      const allowedTools = await resolveAllowedTools(failingClient);
      expect(stderrWrite).toHaveBeenCalledTimes(1);
      expect(stderrWrite).toHaveBeenCalledWith(
        "Could not fetch Shipmail capabilities (Invalid or expired API key). The tool list is unverified and calls may fail.\n",
      );

      const server = createShipmailMcpServer(
        { apiKey: "invalid", baseUrl: undefined },
        allowedTools,
      );
      const client = new Client({ name: "test-client", version: "0.0.0" });
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

      await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);
      try {
        const registeredTools = (await client.listTools()).tools.map((tool) => tool.name).sort();
        expect(registeredTools).toEqual([...MCP_TOOL_NAMES].sort());
      } finally {
        await Promise.all([client.close(), server.close()]);
      }
    } finally {
      stderrWrite.mockRestore();
    }
  });

  test("still rejects a successfully fetched incompatible capability version", async () => {
    const client = clientWithResponse(capabilitiesResponse("999.0", ["shipmail_status"]));

    await expect(resolveAllowedTools(client)).rejects.toThrow(
      "Shipmail capability version 999.0 is incompatible with this shipmail-mcp version.",
    );
  });
});
