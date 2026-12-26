import { Client } from "@modelcontextprotocol/client";
import {
  InMemoryTransport,
  McpServer,
  type StandardSchemaWithJSON,
} from "@modelcontextprotocol/server";
import { describe, expect, spyOn, test } from "bun:test";
import { ShipmailClient } from "shipmail";
import { z } from "zod/v4";

import { registerTools } from "../tools.js";

// A connection covering several organizations must advertise organization_id on its tools, or the
// model has no way to discover how to disambiguate a call. The first implementation spread Zod
// object schemas instead of extending them, which silently added the parameter to nothing; only a
// real tools/list over a transport caught it, so this asserts against the advertised schema.
async function listTools(organizationIds: readonly string[]) {
  const orgs = organizationIds.map((id) => ({ id, name: `Org ${id}` }));
  const shipmail = new ShipmailClient({
    apiKey: "sk_test",
    baseUrl: "https://shipmail.to/api/v1",
    maxRetries: 0,
  });
  const server = new McpServer({ name: "test", version: "0.0.0" });
  registerTools(server, shipmail, undefined, orgs);
  const client = new Client({ name: "test-client", version: "0.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  const { tools } = await client.listTools();
  return tools;
}

type ListedTool = Awaited<ReturnType<typeof listTools>>[number];

const takesInput = (tool: ListedTool): boolean =>
  Object.keys(tool.inputSchema?.properties ?? {}).length > 0;

describe("organization_id tool parameter", () => {
  test("is advertised on every input-taking tool for a multi-organization connection", async () => {
    const tools = await listTools(["org_a", "org_b"]);
    expect(tools.length).toBeGreaterThan(0);

    const missing = tools
      .filter(takesInput)
      .filter((tool) => !tool.inputSchema?.properties?.["organization_id"]);
    expect(missing.map((tool) => tool.name)).toEqual([]);
  });

  test("names the available organizations so the model can pick one", async () => {
    const tools = await listTools(["org_a", "org_b"]);
    const withParam = tools.find((tool) => tool.inputSchema?.properties?.["organization_id"]);
    const organizationSchema = withParam?.inputSchema?.properties?.["organization_id"];
    const description =
      typeof organizationSchema === "object" &&
      organizationSchema !== null &&
      "description" in organizationSchema &&
      typeof organizationSchema.description === "string"
        ? organizationSchema.description
        : undefined;
    expect(description).toContain("org_a");
    expect(description).toContain("org_b");
  });

  test("keeps the tool's own arguments intact alongside the injected one", async () => {
    const tools = await listTools(["org_a", "org_b"]);
    const getMailbox = tools.find((tool) => tool.name === "shipmail_get_mailbox");
    const props = Object.keys(getMailbox?.inputSchema?.properties ?? {});
    expect(props).toContain("organization_id");
    // Extending must not drop the schema it extended.
    expect(props.length).toBeGreaterThan(1);
  });

  // Single-organization connections have nothing to disambiguate, so the parameter would be noise.
  test("is absent for a single-organization connection", async () => {
    const tools = await listTools(["org_only"]);
    const withParam = tools.filter((tool) => tool.inputSchema?.properties?.["organization_id"]);
    expect(withParam).toEqual([]);
  });

  test("is absent when no organizations are supplied (direct API key sessions)", async () => {
    const tools = await listTools([]);
    const withParam = tools.filter((tool) => tool.inputSchema?.properties?.["organization_id"]);
    expect(withParam).toEqual([]);
  });

  test("keeps base tool descriptions identical for single- and multi-organization catalogs", async () => {
    const [single, multi] = await Promise.all([
      listTools(["org_only"]),
      listTools(["org_a", "org_b"]),
    ]);
    const singleDescriptions = new Map(single.map((tool) => [tool.name, tool.description]));

    for (const tool of multi) {
      expect(tool.description).toBe(singleDescriptions.get(tool.name));
      expect(tool.description).not.toMatch(/across_organizations|shipmail_[a-z_]+/);
    }
  });
});

describe("organization_id schema reuse", () => {
  const options = { target: "draft-2020-12" } as const;

  // What tools/list publishes for each tool, before the transport copies it.
  function publishedSchemas(organizationIds: readonly string[]): Map<string, object> {
    const server = new McpServer({ name: "test", version: "0.0.0" });
    const schemas = new Map<string, object>();
    const register = server.registerTool.bind(server);
    server.registerTool = ((...args: Parameters<typeof register>) => {
      const schema = args[1].inputSchema as StandardSchemaWithJSON | undefined;
      if (schema) schemas.set(args[0], schema["~standard"].jsonSchema.input(options));
      return register(...args);
    }) as typeof server.registerTool;
    const shipmail = new ShipmailClient({ apiKey: "sk_test", maxRetries: 0 });
    registerTools(
      server,
      shipmail,
      undefined,
      organizationIds.map((id) => ({ id, name: `Org ${id}` })),
    );
    return schemas;
  }

  function objectsIn(value: unknown, found = new Set<object>()): Set<object> {
    if (typeof value !== "object" || value === null || found.has(value)) return found;
    found.add(value);
    for (const child of Object.values(value)) objectsIn(child, found);
    return found;
  }

  // The hosted route builds a new server for every request, and Zod reads its metadata registry for
  // every schema node it converts to JSON Schema.
  test("converts no schema again for an organization set it has not seen", async () => {
    await listTools(["org_a", "org_b"]);
    await listTools(["org_only"]);
    const nodesConverted = spyOn(z.globalRegistry, "get");
    try {
      z.toJSONSchema(z.object({ id: z.string() }));
      expect(nodesConverted).toHaveBeenCalled();
      nodesConverted.mockClear();

      await listTools(["org_new_1", "org_new_2"]);
      await listTools(["org_new_1", "org_new_2", "org_new_3"]);
      await listTools(["org_only_new"]);
      expect(nodesConverted).toHaveBeenCalledTimes(0);
    } finally {
      nodesConverted.mockRestore();
    }
  });

  test("publishes the single-organization schema plus the parameter, and nothing else", () => {
    const single = publishedSchemas([]);
    const multi = publishedSchemas(["org_a", "org_b"]);
    expect([...multi.keys()]).toEqual([...single.keys()]);
    const organization_id = {
      description: "Organization to act in. This connection covers 2 organizations: org_a, org_b.",
      type: "string",
    };
    for (const [name, schema] of single) {
      // A tool whose arguments are a union of objects has no properties to add the parameter to.
      const expected =
        "properties" in schema
          ? { ...schema, properties: { ...(schema.properties as object), organization_id } }
          : schema;
      expect(JSON.stringify(multi.get(name))).toBe(JSON.stringify(expected));
    }
  });

  test("shares only frozen objects between connections", () => {
    const first = objectsIn([...publishedSchemas(["org_a", "org_b"]).values()]);
    for (const ids of [["org_c", "org_d"], ["org_a", "org_b"], []]) {
      const shared = [...objectsIn([...publishedSchemas(ids).values()])].filter((object) =>
        first.has(object),
      );
      if (ids.length > 0) expect(shared.length).toBeGreaterThan(0);
      expect(shared.filter((object) => !Object.isFrozen(object))).toEqual([]);
      expect(JSON.stringify(shared)).not.toContain("org_a");
    }
  });

  test("gives another set of organizations its own description", async () => {
    await listTools(["org_a", "org_b"]);
    const tools = await listTools(["org_c", "org_d"]);
    const status = tools.find((tool) => tool.inputSchema?.properties?.["organization_id"]);
    expect(JSON.stringify(status?.inputSchema?.properties?.["organization_id"])).toContain("org_c");
    expect(JSON.stringify(status?.inputSchema?.properties?.["organization_id"])).not.toContain(
      "org_a",
    );
  });
});
