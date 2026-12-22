import { performance } from "node:perf_hooks";

import type {
  CallToolResult,
  McpServer,
  StandardSchemaWithJSON,
} from "@modelcontextprotocol/server";
import { type ShipmailClient, ShipmailError } from "shipmail";

import { getMcpCapability } from "../capabilities.js";
import { publishedInputSchema } from "../published-schema.js";
import { errorResult, jsonResult, MCP_SCHEMA_VIOLATION_MARKER } from "../result.js";
import type { LongStringField } from "../sanitize.js";
import { type GrantedOrganization, withOrganizationParam } from "./organization-param.js";
import { createSessionLimiter } from "./session-limits.js";

const DEBUG_ENABLED = process.env["SHIPMAIL_MCP_DEBUG"] === "1";

// Structural duck-typing of Zod's safeParse return so we don't have to import
// a specific Zod base-type symbol (the v4 module exports shift between versions).
// All output schemas in this package are z.object(...), so `data` is always a
// plain record at runtime.
type OutputValidator = {
  readonly safeParse: (value: unknown) =>
    | { readonly success: true; readonly data: Record<string, unknown> }
    | {
        readonly success: false;
        readonly error: {
          readonly issues: ReadonlyArray<{
            readonly path: ReadonlyArray<PropertyKey>;
            readonly message: string;
          }>;
        };
      };
};

class OutputSchemaViolation extends Error {
  constructor(
    public readonly tool: string,
    public readonly issues: string,
  ) {
    super(
      `${MCP_SCHEMA_VIOLATION_MARKER} Upstream returned an unexpected response shape for ${tool}. Details logged on the MCP server stderr.`,
    );
    this.name = "OutputSchemaViolation";
  }
}

/** A tool's answer when it is more than its checked structured content. */
export class ToolOutput {
  constructor(
    readonly structuredContent: unknown,
    readonly finish: (result: CallToolResult) => CallToolResult,
  ) {}
}

export function withMeta(
  structuredContent: unknown,
  meta: Readonly<Record<string, unknown>>,
): ToolOutput {
  return new ToolOutput(structuredContent, (result) => ({ ...result, _meta: { ...meta } }));
}

/**
 * One tool. Whether it reads, destroys or reaches outside is declared once, in the capability
 * registry (capabilities.ts), which also decides who may call it.
 */
export type ToolDefinition<Input> = {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  /** Every answer is checked against it. It is not published (published-schema.ts). */
  readonly outputSchema: OutputValidator;
  readonly idempotentHint?: boolean;
  readonly _meta?: Record<string, unknown>;
  readonly longField?: LongStringField;
} & (
  | {
      readonly inputSchema: StandardSchemaWithJSON<unknown, Input>;
      /** Resolves to the structured content, or a `ToolOutput` that adds to it. */
      readonly run: (input: Input) => Promise<unknown>;
    }
  | { readonly inputSchema?: undefined; readonly run: () => Promise<unknown> }
);

/** What the tools of one resource are registered with. */
export type ToolContext = {
  readonly defineTool: <Input>(tool: ToolDefinition<Input>) => void;
  readonly client: ShipmailClient;
  readonly grantedOrganizations: readonly GrantedOrganization[];
};

function logToolCall(name: string, durationMs: number, error?: ShipmailError | Error): void {
  const entry: Record<string, unknown> = {
    tool: name,
    duration_ms: Math.round(durationMs),
  };
  if (error instanceof ShipmailError) {
    entry["error_type"] = error.type ?? "unknown";
    if (DEBUG_ENABLED) {
      if (error.requestId) entry["request_id"] = error.requestId;
      if (error.status !== undefined) entry["status"] = error.status;
    }
  } else if (error) {
    entry["error_type"] = error.name;
  } else {
    entry["status"] = "ok";
  }
  process.stderr.write(`${JSON.stringify(entry)}\n`);
}

async function answer(
  tool: Pick<ToolDefinition<unknown>, "name" | "outputSchema" | "longField">,
  run: () => Promise<unknown>,
): Promise<CallToolResult> {
  const { name, outputSchema, longField } = tool;
  const start = performance.now();
  try {
    const output = await run();
    const extended = output instanceof ToolOutput ? output : null;
    const parsed = outputSchema.safeParse(extended ? extended.structuredContent : output);
    if (!parsed.success) {
      // Upstream returned a shape we didn't expect (API drift, malformed
      // response, etc.). Log issue paths server-side; surface a generic
      // error to the LLM. Never forward unvalidated content.
      const issues = parsed.error.issues
        .slice(0, 5)
        .map(
          (issue) =>
            `${issue.path.length === 0 ? "(root)" : issue.path.join(".")}: ${issue.message}`,
        )
        .join("; ");
      throw new OutputSchemaViolation(name, issues);
    }
    logToolCall(name, performance.now() - start);
    const result = jsonResult(parsed.data, longField);
    return extended ? extended.finish(result) : result;
  } catch (error) {
    if (error instanceof OutputSchemaViolation) {
      process.stderr.write(
        `${JSON.stringify({ tool: error.tool, output_schema_violation: error.issues })}\n`,
      );
    }
    logToolCall(name, performance.now() - start, error instanceof Error ? error : undefined);
    return errorResult(error);
  }
}

export type ToolRegistrationResult = {
  readonly knownTools: readonly string[];
  readonly enabledTools: readonly string[];
};

/** Registers the tools the connection may use, and reports the ones it left out. */
export function createToolRegistrar(
  server: McpServer,
  allowedTools: ReadonlySet<string> | undefined,
  organizationIds: readonly string[],
): Pick<ToolContext, "defineTool"> & ToolRegistrationResult {
  const knownTools: string[] = [];
  const enabledTools: string[] = [];
  const countCall = createSessionLimiter();

  function defineTool<Input>(tool: ToolDefinition<Input>): void {
    const { name, title, _meta, idempotentHint } = tool;
    knownTools.push(name);
    if (allowedTools && !allowedTools.has(name)) return;
    const capability = getMcpCapability(name);
    if (!capability) throw new Error(`MCP tool ${name} has no capability registry entry.`);
    const extraScope = capability.conditionalScope;
    const config = {
      title,
      description: extraScope
        ? `${tool.description} Also requires ${extraScope.scope} when ${extraScope.when}.`
        : tool.description,
      ...(_meta === undefined ? {} : { _meta }),
      annotations: {
        ...(idempotentHint === undefined ? {} : { idempotentHint }),
        ...capability.annotations,
        title,
      },
    };
    const call = (run: () => Promise<unknown>): Promise<CallToolResult> =>
      answer(tool, () => {
        countCall(name);
        return run();
      });
    if (tool.inputSchema === undefined) {
      const { run } = tool;
      server.registerTool(name, config, () => call(run));
    } else {
      const { run } = tool;
      const inputSchema = publishedInputSchema(
        withOrganizationParam(tool.inputSchema, organizationIds),
      );
      server.registerTool(name, { ...config, inputSchema }, (input: Input) =>
        call(() => run(input)),
      );
    }
    enabledTools.push(name);
  }

  return { defineTool, knownTools, enabledTools };
}
