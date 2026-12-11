import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { expect, test } from "bun:test";
import { ShipmailClient } from "shipmail";

import { getAllowedMcpToolNames } from "../capabilities.js";
import { registerTools } from "../tools.js";

test("newsletter flow tools publish versions and return per-subscriber run results", async () => {
  const calls: Request[] = [];
  const timestamp = "2026-11-25T10:00:00.000Z";
  const graph = {
    trigger: { kind: "api" },
    first: "stp_000000000001",
    steps: {
      stp_000000000001: { kind: "email", newsletterId: "nws_1", next: "stp_000000000002" },
      stp_000000000002: {
        kind: "condition",
        condition: { kind: "clicked", stepId: null },
        yes: "stp_000000000003",
        no: null,
        then: "stp_000000000004",
      },
      stp_000000000003: { kind: "exit" },
      stp_000000000004: { kind: "wait", minutes: 60, from: "last_email", next: "stp_000000000005" },
      stp_000000000005: { kind: "set_field", key: "plan", value: null, next: null },
    },
  };
  const version = {
    id: "nwsflv_1",
    number: 1,
    revision: 2,
    graph,
    published_at: timestamp,
    updated_at: timestamp,
  };
  const data = [
    { subscriber_id: "audmem_1", status: "already_ran" },
    { subscriber_id: "audmem_2", status: "refused_by_key" },
  ];
  const fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const request = new Request(input, init);
      calls.push(request);
      if (request.method === "PUT") return Response.json({ ...version, published_at: null });
      if (request.method === "DELETE") return new Response(null, { status: 204 });
      if (request.url.endsWith("/publish")) return Response.json({ version, moved_runs: 0 });
      return Response.json({ data });
    },
    { preconnect: globalThis.fetch.preconnect },
  );
  const api = new ShipmailClient({ apiKey: "sm_live_test", maxRetries: 0, fetch });
  const server = new McpServer({ name: "test", version: "0.0.0" });
  registerTools(
    server,
    api,
    getAllowedMcpToolNames(
      ["newsletters:read", "newsletters:write", "audiences:write"],
      "hostedOAuth",
    ),
    [
      { id: "org_first", name: "First" },
      { id: "org_second", name: "Second" },
    ],
  );
  const client = new Client({ name: "test-client", version: "0.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);

  try {
    const catalog = (await client.listTools()).tools;
    expect(
      catalog.find(({ name }) => name === "shipmail_create_welcome_step")?.description,
    ).toContain("Deprecated");
    expect(
      catalog.find(({ name }) => name === "shipmail_save_newsletter_flow_draft")?.inputSchema
        .properties,
    ).toHaveProperty("organization_id");
    for (const name of [
      "shipmail_save_newsletter_flow_draft",
      "shipmail_publish_newsletter_flow",
      "shipmail_resume_newsletter_flow",
      "shipmail_start_newsletter_flow_runs",
      "shipmail_update_newsletter_flow",
      "shipmail_update_welcome_sequence",
    ]) {
      expect(catalog.find((tool) => tool.name === name)?.description).toContain(
        "Also requires audiences:write",
      );
    }
    const draft = await client.callTool({
      name: "shipmail_save_newsletter_flow_draft",
      arguments: { id: "nwsflow_1", revision: 1, graph },
    });
    expect(draft.isError).not.toBe(true);
    expect(draft.structuredContent).toMatchObject({ graph, revision: 2 });
    const publish = await client.callTool({
      name: "shipmail_publish_newsletter_flow",
      arguments: {
        id: "nwsflow_1",
        revision: 2,
        email_updated_at: { nws_1: timestamp },
        move_runs: false,
        idempotency_key: "publish_1",
      },
    });
    expect(publish.isError).not.toBe(true);
    expect(publish.structuredContent).toEqual({ version, moved_runs: 0 });
    const start = await client.callTool({
      name: "shipmail_start_newsletter_flow_runs",
      arguments: { id: "nwsflow_1", subscriber_ids: ["audmem_1", "audmem_2"] },
    });
    expect(start.structuredContent).toEqual({ data });
    const stop = await client.callTool({
      name: "shipmail_stop_newsletter_flow_run",
      arguments: { id: "nwsflow_1", run_id: "nwsrun_1" },
    });
    expect(stop.structuredContent).toEqual({ result: { ok: true, id: "nwsrun_1" } });
    expect(calls.map(({ method, url }) => [method, new URL(url).pathname])).toEqual([
      ["PUT", "/api/v1/newsletter-flows/nwsflow_1/draft"],
      ["POST", "/api/v1/newsletter-flows/nwsflow_1/publish"],
      ["POST", "/api/v1/newsletter-flows/nwsflow_1/runs"],
      ["DELETE", "/api/v1/newsletter-flows/nwsflow_1/runs/nwsrun_1"],
    ]);
    expect(await calls[0]?.json()).toEqual({ revision: 1, graph });
    expect(await calls[1]?.json()).toEqual({
      revision: 2,
      email_updated_at: { nws_1: timestamp },
      move_runs: false,
    });
    expect(calls[1]?.headers.get("idempotency-key")).toBe("publish_1");

    const invalid = await client.callTool({
      name: "shipmail_create_newsletter_flow_email",
      arguments: {
        id: "nwsflow_1",
        blocks: [{ type: "paragraph", body: "Hello" }],
        content_markdown: "Hello",
      },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(4);
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
});

test("newsletter flow write tools require newsletters:write", () => {
  const allowed = getAllowedMcpToolNames(["newsletters:read"], "hostedOAuth");
  expect(allowed.has("shipmail_list_newsletter_flows")).toBe(true);
  expect(allowed.has("shipmail_publish_newsletter_flow")).toBe(false);
  expect(allowed.has("shipmail_start_newsletter_flow_runs")).toBe(false);
  const newsletterWriter = getAllowedMcpToolNames(["newsletters:write"], "hostedOAuth");
  expect(newsletterWriter.has("shipmail_save_newsletter_flow_draft")).toBe(true);
  expect(newsletterWriter.has("shipmail_start_newsletter_flow_runs")).toBe(true);
});
