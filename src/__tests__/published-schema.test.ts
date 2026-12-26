import Ajv2020 from "ajv/dist/2020";
import { describe, expect, spyOn, test } from "bun:test";
import { z } from "zod/v4";

import {
  MAX_PUBLISHED_SCHEMA_DEPTH,
  publishedInputSchema,
  trimPublishedJsonSchema,
} from "../published-schema.js";

const options = { target: "draft-2020-12" } as const;

describe("publishedInputSchema", () => {
  test("converts a schema once and keeps validating with the original", async () => {
    const schema = z.object({ id: z.string().regex(/^a+$/) });
    const convert = spyOn(schema["~standard"].jsonSchema, "input");

    const first = publishedInputSchema(schema);
    const second = publishedInputSchema(schema);
    expect(second).toBe(first);
    expect(first["~standard"].jsonSchema.input(options)).toBe(
      second["~standard"].jsonSchema.input(options),
    );
    expect(convert).toHaveBeenCalledTimes(1);
    expect(first["~standard"].jsonSchema.input(options)).not.toHaveProperty(
      "properties.id.pattern",
    );
    expect(await first["~standard"].validate({ id: "b" })).toHaveProperty("issues");
  });

  test("refuses a change to the schema that all connections share", () => {
    const published = publishedInputSchema(z.object({ kind: z.enum(["a", "b"]) }));
    const json = published["~standard"].jsonSchema.input(options);

    expect(() => Object.assign(json, { title: "changed" })).toThrow(TypeError);
    expect(() => Object.assign(json["properties"] as object, { extra: {} })).toThrow(TypeError);
    expect(() => {
      (json as { properties: { kind: { enum: string[] } } }).properties.kind.enum.push("c");
    }).toThrow(TypeError);
    expect(() => Object.assign(published["~standard"], { validate: () => ({}) })).toThrow(
      TypeError,
    );
  });

  test("converts again for library options it cannot key on", () => {
    const schema = z.object({ id: z.string() });
    const convert = spyOn(schema["~standard"].jsonSchema, "input");
    const cached = publishedInputSchema(schema);

    cached["~standard"].jsonSchema.input({
      ...options,
      libraryOptions: { unrepresentable: "any" },
    });
    cached["~standard"].jsonSchema.input({
      ...options,
      libraryOptions: { unrepresentable: "any" },
    });
    expect(convert).toHaveBeenCalledTimes(2);
  });
});

describe("trimPublishedJsonSchema", () => {
  test("drops validation-only keywords and keeps what guides a model", () => {
    const trimmed = trimPublishedJsonSchema(
      z
        .object({
          id: z.string().min(1).max(100).regex(/^x_/).describe("Resource ID."),
          limit: z.number().int().min(1).max(100).optional(),
          status: z.enum(["draft", "sent"]),
        })
        .toJSONSchema(),
    );

    expect(trimmed).toEqual({
      type: "object",
      properties: {
        id: { type: "string", description: "Resource ID." },
        limit: { type: "integer", minimum: 1, maximum: 100 },
        status: { type: "string", enum: ["draft", "sent"] },
      },
      required: ["id", "status"],
    });
  });

  test("drops a propertyNames that only says keys are strings and keeps record values", () => {
    const trimmed = trimPublishedJsonSchema(
      z.object({ fields: z.record(z.string().regex(/^[a-z]+$/), z.number()) }).toJSONSchema(),
    );
    expect(trimmed["properties"]).toEqual({
      fields: { type: "object", additionalProperties: { type: "number" } },
    });
  });

  test("writes a nullable field as a type list", () => {
    const trimmed = trimPublishedJsonSchema(
      z.object({ mode: z.enum(["a", "b"]).nullable() }).toJSONSchema(),
    );
    expect(trimmed["properties"]).toEqual({
      mode: { type: ["string", "null"], enum: ["a", "b", null] },
    });
  });

  test("keeps a nullable literal as a union", () => {
    const trimmed = trimPublishedJsonSchema(
      z.object({ role: z.literal("editor").nullable() }).toJSONSchema(),
    );
    expect(trimmed).toHaveProperty("properties.role.anyOf", [
      { type: "string", const: "editor" },
      { type: "null" },
    ]);
  });

  test("publishes a large tagged union as one object that lists each variant's fields", () => {
    const block = z.discriminatedUnion("type", [
      z.object({ type: z.literal("heading"), text: z.string(), level: z.number().optional() }),
      z.object({ type: z.literal("paragraph"), body: z.string() }),
      z.object({ type: z.literal("divider") }),
      z.object({ type: z.literal("image"), url: z.string(), alt: z.string() }),
    ]);
    const trimmed = trimPublishedJsonSchema(z.object({ blocks: z.array(block) }).toJSONSchema());

    expect(trimmed).toHaveProperty("properties.blocks.items", {
      type: "object",
      description:
        "By type, ? marks optional: heading (text, level?); paragraph (body); divider; image (url, alt).",
      properties: { type: { type: "string", enum: ["heading", "paragraph", "divider", "image"] } },
      required: ["type"],
    });
  });

  test("names a field every variant takes once", () => {
    const visibility = z.enum(["all", "web"]).optional();
    const block = z.discriminatedUnion("type", [
      z.object({ type: z.literal("heading"), visibility, text: z.string() }),
      z.object({ type: z.literal("paragraph"), visibility, body: z.string() }),
      z.object({ type: z.literal("divider"), visibility }),
      z.object({ type: z.literal("image"), visibility, url: z.string() }),
    ]);
    const trimmed = trimPublishedJsonSchema(block.toJSONSchema());

    expect(trimmed["description"]).toBe(
      "Every type takes visibility?=all|web. By type, ? marks optional: heading (text); paragraph (body); divider; image (url).",
    );
  });

  test("publishes a schema nested past the cap as its type and description", () => {
    let leaf: z.ZodType = z.object({ value: z.string() }).describe("Innermost.");
    for (let level = 0; level < MAX_PUBLISHED_SCHEMA_DEPTH + 2; level += 1) {
      leaf = z.object({ next: leaf });
    }
    const trimmed = trimPublishedJsonSchema(leaf.toJSONSchema());

    let node: unknown = trimmed;
    let depth = 0;
    while (typeof node === "object" && node !== null && "properties" in node) {
      node = (node.properties as Record<string, unknown>)["next"];
      depth += 1;
    }
    expect(depth).toBe(MAX_PUBLISHED_SCHEMA_DEPTH + 1);
    expect(node).toEqual({ type: "object" });
  });

  function nested(inner: z.ZodType, levels = MAX_PUBLISHED_SCHEMA_DEPTH): z.ZodType {
    let schema = inner;
    for (let level = 0; level < levels; level += 1) schema = z.object({ next: schema });
    return schema;
  }

  function nestedInput(inner: unknown, levels: number): unknown {
    let input = inner;
    for (let level = 0; level < levels; level += 1) input = { next: input };
    return input;
  }

  test("keeps enum and const values past the cap", () => {
    const trimmed = trimPublishedJsonSchema(
      nested(z.object({ op: z.enum(["exact", "prefix"]) })).toJSONSchema(),
    );
    expect(JSON.stringify(trimmed)).toContain('"enum":["exact","prefix"]');
  });

  test("never rejects an input Zod accepts when the cap collapses a union", () => {
    const ajv = new Ajv2020({ strict: false });
    const rule = z.discriminatedUnion("operator", [
      z.object({ kind: z.literal("field"), operator: z.literal("equals"), value: z.string() }),
      z.object({ kind: z.literal("field"), operator: z.literal("is_set"), value: z.string() }),
    ]);
    const input = { kind: "field", operator: "is_set", value: "x" };
    // The branches, their fields, or the whole union fall past the cap.
    for (const levels of [-1, 0, 1].map((offset) => MAX_PUBLISHED_SCHEMA_DEPTH + offset)) {
      const schema = nested(rule, levels);
      const wrapped = nestedInput(input, levels);
      expect(schema.safeParse(wrapped).success).toBe(true);
      const published = trimPublishedJsonSchema(schema.toJSONSchema());
      expect(ajv.validate(published, wrapped)).toBe(true);
    }
  });

  test("publishes a union whose trimmed branches become identical as one node", () => {
    const union = z
      .union([
        z.object({ a: z.object({ x: z.string() }) }),
        z.object({ a: z.object({ y: z.string() }) }),
      ])
      .describe("Either shape.");
    const trimmed = trimPublishedJsonSchema(nested(union).toJSONSchema());
    let node: unknown = trimmed;
    for (let level = 0; level < MAX_PUBLISHED_SCHEMA_DEPTH; level += 1) {
      node = (node as { properties: Record<string, unknown> }).properties["next"];
    }
    expect(node).toEqual({ description: "Either shape." });
  });
});
