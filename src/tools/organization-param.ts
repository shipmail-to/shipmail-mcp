import { z } from "zod/v4";

// When a connection holds grants for several organizations, every tool takes an optional
// organization_id so the caller can say which one it means. Injecting it here rather than in each
// tool definition keeps one source of truth for the parameter and its description. Single-grant
// connections never see the parameter: there is nothing to disambiguate.
export type GrantedOrganization = { readonly id: string; readonly name: string };

function organizationField(organizationIds: readonly string[]): z.ZodOptional<z.ZodString> {
  return z
    .string()
    .optional()
    .describe(
      `Organization to act in. This connection covers ${organizationIds.length} organizations: ${organizationIds.join(", ")}.`,
    );
}

// The hosted server is rebuilt for every request. Without this memo a connection with several
// organizations extended every tool schema again on each request, so publishedInputSchema never
// hit: tools/list spent 20 to 30 ms converting schemas, and Zod compiled each new schema again on
// its first parse.
const MAX_ORGANIZATION_SETS_PER_SCHEMA = 64;
const organizationSchemas = new WeakMap<object, Map<string, unknown>>();

export function withOrganizationParam<T>(inputSchema: T, organizationIds: readonly string[]): T;
export function withOrganizationParam(
  inputSchema: unknown,
  organizationIds: readonly string[],
): unknown {
  if (organizationIds.length < 2) return inputSchema;
  if (typeof inputSchema !== "object" || inputSchema === null) return inputSchema;

  const key = organizationIds.join("\n");
  let bySet = organizationSchemas.get(inputSchema);
  if (!bySet) {
    bySet = new Map();
    organizationSchemas.set(inputSchema, bySet);
  }
  const cached = bySet.get(key);
  if (cached !== undefined) return cached;

  const extended = extendWithOrganizationParam(inputSchema, organizationIds);
  if (bySet.size >= MAX_ORGANIZATION_SETS_PER_SCHEMA) {
    const oldest = bySet.keys().next();
    if (!oldest.done) bySet.delete(oldest.value);
  }
  bySet.set(key, extended);
  return extended;
}

function extendWithOrganizationParam(
  inputSchema: object,
  organizationIds: readonly string[],
): unknown {
  // Tools declare inputs either as a whole Zod object or as a bare field map. Zod objects have to
  // be extended rather than spread: spreading one copies its internals and produces a broken
  // schema, which is how this silently added the parameter to nothing at all.
  if ("_def" in inputSchema || "~standard" in inputSchema) {
    if (!("extend" in inputSchema) || typeof inputSchema.extend !== "function") return inputSchema;
    return inputSchema.extend({ organization_id: organizationField(organizationIds) });
  }

  return { ...inputSchema, organization_id: organizationField(organizationIds) };
}
