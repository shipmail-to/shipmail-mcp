import type { StandardSchemaWithJSON } from "@modelcontextprotocol/server";

// Clients receive every tool's JSON Schema on each `tools/list`. Anthropic's connector directory
// rejects a listing whose text and tool list exceed 250 KB together, and schemas that nest deeply.
// With all 250 Full access tools, the untrimmed list was 1,008 KB and 24 levels deep (2026-12-11).
//
// Only the published JSON Schema is trimmed. Zod still validates every argument and every result
// at runtime, so a keyword dropped here still rejects bad input with a precise error. Output schemas
// are not published at all: results carry `structuredContent` and its JSON text either way.

// A schema nested deeper than this is published as its type, values and description only. Every
// Full access tool fit within six levels on 2026-12-11, so nothing is summarized yet.
export const MAX_PUBLISHED_SCHEMA_DEPTH = 6;

// Constraints that Zod enforces and that teach a model little. Each tool keeps its descriptions,
// types, enums, required fields and numeric bounds.
const VALIDATION_ONLY_KEYWORDS = new Set<string>(["$schema", "pattern", "minLength", "maxLength"]);

// Zod gives every `.int()` the safe-integer range, which tells a model nothing.
function isSafeIntegerBound(keyword: string, value: unknown): boolean {
  return (
    (keyword === "maximum" && value === Number.MAX_SAFE_INTEGER) ||
    (keyword === "minimum" && value === Number.MIN_SAFE_INTEGER)
  );
}

const SCHEMA_KEYWORDS = new Set<string>([
  "additionalProperties",
  "contains",
  "items",
  "not",
  "propertyNames",
  "unevaluatedProperties",
]);
const UNION_KEYWORDS = new Set<string>(["anyOf", "oneOf"]);
const SCHEMA_LIST_KEYWORDS = new Set<string>(["prefixItems"]);
// Records keyed by a name the schema author chose: only their values are schemas.
const SCHEMA_RECORD_KEYWORDS = new Set<string>([
  "$defs",
  "definitions",
  "dependentSchemas",
  "patternProperties",
  "properties",
]);

export type SchemaNode = Record<string, unknown>;

export function isSchemaNode(value: unknown): value is SchemaNode {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullBranch(value: unknown): boolean {
  return isSchemaNode(value) && value["type"] === "null" && Object.keys(value).length === 1;
}

// Zod writes `.nullable()` as `anyOf: [X, {type: "null"}]`. When X is a single typed schema, the
// same meaning fits in X with `"null"` added to its type, one level shallower and shorter.
function mergeNullable(node: SchemaNode): SchemaNode {
  const branches = node["anyOf"];
  if (!Array.isArray(branches) || branches.length !== 2) return node;
  const nullIndex = branches.findIndex(isNullBranch);
  if (nullIndex === -1) return node;
  const other: unknown = branches[1 - nullIndex];
  // A `const` cannot take a second value, so a nullable literal stays a union.
  if (!isSchemaNode(other) || typeof other["type"] !== "string") return node;
  if ("anyOf" in other || "const" in other) return node;
  const { anyOf: _anyOf, ...rest } = node;
  const merged: SchemaNode = { ...other, ...rest, type: [other["type"], "null"] };
  const values = other["enum"];
  if (Array.isArray(values) && !values.includes(null)) merged["enum"] = [...values, null];
  return merged;
}

// A tagged union with this many variants is published as one object. Newsletter blocks, flow graph
// nodes and automation steps were most of the list's size and depth.
const MIN_SUMMARIZED_UNION = 4;

function constValue(schema: unknown): string | undefined {
  if (!isSchemaNode(schema)) return undefined;
  if (typeof schema["const"] === "string") return schema["const"];
  const values = schema["enum"];
  return Array.isArray(values) && values.length === 1 && typeof values[0] === "string"
    ? values[0]
    : undefined;
}

function variantFieldList(branch: SchemaNode, tag: string): string[] {
  const properties = isSchemaNode(branch["properties"]) ? branch["properties"] : {};
  const required = Array.isArray(branch["required"]) ? branch["required"] : [];
  return Object.keys(properties)
    .filter((name) => name !== tag)
    .map((name) => {
      const field = properties[name];
      const values = isSchemaNode(field) && Array.isArray(field["enum"]) ? field["enum"] : [];
      const choice = values.length > 1 ? `=${values.join("|")}` : "";
      return `${name}${required.includes(name) ? "" : "?"}${choice}`;
    });
}

// Returns the union as one object with its tag as an enum and each variant's fields in the
// description, or undefined when the branches are not objects told apart by one constant field.
function summarizeTaggedUnion(node: SchemaNode): SchemaNode | undefined {
  const keyword = Array.isArray(node["oneOf"]) ? "oneOf" : "anyOf";
  const branches = node[keyword];
  if (!Array.isArray(branches) || branches.length < MIN_SUMMARIZED_UNION) return undefined;
  if (!branches.every(isSchemaNode)) return undefined;
  const first = branches[0];
  const firstProperties = isSchemaNode(first?.["properties"]) ? first["properties"] : {};
  const tag = Object.keys(firstProperties).find((name) =>
    branches.every(
      (branch) =>
        isSchemaNode(branch["properties"]) && constValue(branch["properties"][name]) !== undefined,
    ),
  );
  if (tag === undefined) return undefined;
  const values: string[] = [];
  const fieldLists: string[][] = [];
  for (const branch of branches) {
    const value = isSchemaNode(branch["properties"])
      ? constValue(branch["properties"][tag])
      : undefined;
    if (value === undefined) return undefined;
    values.push(value);
    fieldLists.push(variantFieldList(branch, tag));
  }
  // A field every variant takes is named once rather than in each variant.
  const shared = fieldLists[0]?.filter((field) => fieldLists.every((list) => list.includes(field)));
  const variants = values.map((value, index) => {
    const fields = (fieldLists[index] ?? []).filter((field) => !shared?.includes(field));
    return fields.length === 0 ? value : `${value} (${fields.join(", ")})`;
  });
  const lead = typeof node["description"] === "string" ? `${node["description"]} ` : "";
  const every = shared?.length ? `Every ${tag} takes ${shared.join(", ")}. ` : "";
  return {
    type: "object",
    description: `${lead}${every}By ${tag}, ? marks optional: ${variants.join("; ")}.`,
    properties: { [tag]: { type: "string", enum: values } },
    required: [tag],
  };
}

/**
 * Set through `.meta()` on an argument that repeats a large schema of another tool: only its type
 * and description are published, and the description names that tool. Zod still checks the value.
 */
export const PUBLISH_SUMMARY = "x-publish-summary";

const SUMMARY_KEYWORDS = ["type", "const", "enum", "description"];

function summarize(node: SchemaNode): SchemaNode {
  const summary: SchemaNode = {};
  for (const keyword of SUMMARY_KEYWORDS) {
    if (node[keyword] !== undefined) summary[keyword] = node[keyword];
  }
  // Some clients refuse an array without items.
  if (node["type"] === "array") summary["items"] = {};
  return summary;
}

// Trimming loosens each branch, so two branches may then match the same input, which `oneOf` would
// reject: a union is published as `anyOf`. Returns undefined when trimming made two branches
// identical, since they then no longer tell the model apart.
function trimUnion(branches: unknown[], depth: number): unknown[] | undefined {
  const trimmed = branches.map((branch) => trimValue(branch, depth + 1));
  const distinct = (list: unknown[]) => new Set(list.map((branch) => JSON.stringify(branch))).size;
  return distinct(trimmed) < distinct(branches) ? undefined : trimmed;
}

function trimValue(value: unknown, depth: number): unknown {
  return isSchemaNode(value) ? trimNode(value, depth) : value;
}

// `additionalProperties: false` only makes validation reject unknown keys, and a `propertyNames`
// left with no pattern says only that keys are strings.
function isValidationOnly(keyword: string, value: unknown): boolean {
  if (VALIDATION_ONLY_KEYWORDS.has(keyword) || isSafeIntegerBound(keyword, value)) return true;
  if (keyword === "additionalProperties") return value === false;
  if (keyword === "propertyNames") {
    return (
      isSchemaNode(value) &&
      Object.keys(value).every((key) => key === "type" || VALIDATION_ONLY_KEYWORDS.has(key))
    );
  }
  return false;
}

// A node with both `anyOf` and `oneOf` keeps the second union as an `allOf` entry.
function appendAllOf(node: SchemaNode, entries: unknown[]): void {
  const existing = node["allOf"];
  node["allOf"] = [...(Array.isArray(existing) ? existing : []), ...entries];
}

function trimNode(input: SchemaNode, depth: number): SchemaNode {
  const node = mergeNullable(input);
  if (depth > MAX_PUBLISHED_SCHEMA_DEPTH || node[PUBLISH_SUMMARY]) return summarize(node);
  const union = summarizeTaggedUnion(node);
  if (union) return union;
  const trimmed: SchemaNode = {};
  for (const keyword of Object.keys(node)) {
    const value = node[keyword];
    if (isValidationOnly(keyword, value)) continue;
    if (SCHEMA_KEYWORDS.has(keyword)) {
      trimmed[keyword] = trimValue(value, depth + 1);
    } else if (UNION_KEYWORDS.has(keyword) && Array.isArray(value)) {
      const branches = trimUnion(value, depth);
      // A collapsed union is published as one permissive node.
      if (branches === undefined) return summarize(node);
      if (trimmed["anyOf"] === undefined) trimmed["anyOf"] = branches;
      else appendAllOf(trimmed, [{ anyOf: branches }]);
    } else if (keyword === "allOf" && Array.isArray(value)) {
      appendAllOf(
        trimmed,
        value.map((branch) => trimValue(branch, depth + 1)),
      );
    } else if (SCHEMA_LIST_KEYWORDS.has(keyword) && Array.isArray(value)) {
      trimmed[keyword] = value.map((branch) => trimValue(branch, depth + 1));
    } else if (SCHEMA_RECORD_KEYWORDS.has(keyword) && isSchemaNode(value)) {
      const record: SchemaNode = {};
      for (const name of Object.keys(value)) {
        // A `$defs` entry is reached through `$ref` from any depth, so it counts from the root.
        record[name] = trimValue(value[name], keyword === "properties" ? depth + 1 : 1);
      }
      trimmed[keyword] = record;
    } else {
      trimmed[keyword] = value;
    }
  }
  return trimmed;
}

/** Returns the JSON Schema a client receives for a tool argument schema. */
export function trimPublishedJsonSchema(schema: SchemaNode): SchemaNode {
  return trimNode(schema, 0);
}

type JsonSchemaOptions = Parameters<StandardSchemaWithJSON["~standard"]["jsonSchema"]["input"]>[0];

const cachedSchemas = new WeakMap<StandardSchemaWithJSON, StandardSchemaWithJSON>();

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/**
 * Returns the schema with its published JSON Schema trimmed and computed once per process. The
 * hosted server is rebuilt for every request, and converting all tool schemas again each time
 * blocked the event loop for about 45 ms per `tools/list`. A schema's JSON Schema never changes, so
 * the result is shared between all connections and frozen.
 *
 * The result keeps the type of its argument so a tool callback still infers its arguments, but it
 * is only a Standard Schema: pass it to the MCP SDK, which reads `~standard` alone. Validation
 * still runs the original schema.
 */
export function publishedInputSchema<S extends StandardSchemaWithJSON>(schema: S): S;
export function publishedInputSchema(schema: StandardSchemaWithJSON): StandardSchemaWithJSON {
  const existing = cachedSchemas.get(schema);
  if (existing) return existing;
  const standard = schema["~standard"];
  const results = new Map<string, Record<string, unknown>>();
  const cached =
    (io: "input" | "output") =>
    (options: JsonSchemaOptions): Record<string, unknown> => {
      if (options.libraryOptions) return trimPublishedJsonSchema(standard.jsonSchema[io](options));
      const key = `${io}:${options.target}`;
      const hit = results.get(key);
      if (hit) return hit;
      const result = deepFreeze(trimPublishedJsonSchema(standard.jsonSchema[io](options)));
      results.set(key, result);
      return result;
    };
  const wrapped: StandardSchemaWithJSON = deepFreeze({
    "~standard": { ...standard, jsonSchema: { input: cached("input"), output: cached("output") } },
  });
  cachedSchemas.set(schema, wrapped);
  return wrapped;
}
