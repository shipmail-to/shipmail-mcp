import type { StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import { z } from "zod/v4";

import { isSchemaNode, publishedInputSchema, type SchemaNode } from "../published-schema.js";

// When a connection holds grants for several organizations, every tool takes an optional
// organization_id so the caller can say which one it means. Injecting it here rather than in each
// tool definition keeps one source of truth for the parameter and its description. Single-grant
// connections never see the parameter: there is nothing to disambiguate.
export type GrantedOrganization = { readonly id: string; readonly name: string };

const ORGANIZATION_PARAM = "organization_id";

const organizationField = z.string().optional().describe("Organization to act in.");

// The hosted server is rebuilt for every request. Converting every tool schema for one connection's
// organizations blocked the event loop for about 45 ms, and keeping the results held 1.5 MB per set
// of organizations. So only what is the same for every connection is kept here: each tool schema
// extended once, with a description that names no organization.
const extendedSchemas = new WeakMap<StandardSchemaWithJSON, StandardSchemaWithJSON>();

function withOrganizationField(inputSchema: StandardSchemaWithJSON): StandardSchemaWithJSON {
  const existing = extendedSchemas.get(inputSchema);
  if (existing) return existing;
  // Zod objects have to be extended rather than spread: spreading one copies its internals and
  // produces a broken schema, which is how this silently added the parameter to nothing at all.
  const extended: StandardSchemaWithJSON =
    inputSchema instanceof z.ZodObject
      ? inputSchema.extend({ [ORGANIZATION_PARAM]: organizationField })
      : inputSchema;
  extendedSchemas.set(inputSchema, extended);
  return extended;
}

// Copies every object it changes, since the published schema is shared by all connections.
function describeOrganizationParam(published: SchemaNode, description: string): SchemaNode {
  const properties = published["properties"];
  if (!isSchemaNode(properties)) return published;
  const field = properties[ORGANIZATION_PARAM];
  if (!isSchemaNode(field)) return published;
  return {
    ...published,
    properties: { ...properties, [ORGANIZATION_PARAM]: { ...field, description } },
  };
}

/**
 * Returns the schema a connection registers a tool with. For several organizations it takes
 * organization_id, described with the ids of this connection. The ids are added to a copy each time
 * the schema is published and are never cached.
 */
export function connectionInputSchema<S extends StandardSchemaWithJSON>(
  inputSchema: S,
  organizationIds: readonly string[],
): S;
export function connectionInputSchema(
  inputSchema: StandardSchemaWithJSON,
  organizationIds: readonly string[],
): StandardSchemaWithJSON {
  if (organizationIds.length < 2) return publishedInputSchema(inputSchema);
  const standard = publishedInputSchema(withOrganizationField(inputSchema))["~standard"];
  const description = `Organization to act in. This connection covers ${organizationIds.length} organizations: ${organizationIds.join(", ")}.`;
  return {
    "~standard": {
      ...standard,
      jsonSchema: {
        input: (options) =>
          describeOrganizationParam(standard.jsonSchema.input(options), description),
        output: (options) =>
          describeOrganizationParam(standard.jsonSchema.output(options), description),
      },
    },
  };
}
