import type { CallToolResult } from "@modelcontextprotocol/server";
import {
  ConflictError,
  type ErrorDetail,
  QuotaExceededError,
  RateLimitError,
  ReconciliationRequiredError,
  ShipmailError,
  ValidationError,
} from "shipmail";

import type { LongStringField } from "./sanitize.js";
import { sanitizeRecord, sanitizeString, sanitizeValue } from "./sanitize.js";

const MAX_ERROR_MESSAGE_LENGTH = 500;
const SAFE_ERROR_TYPES = new Set([
  "validation_error",
  "not_found",
  "conflict",
  "rate_limit_error",
  "authentication_error",
  "authorization_error",
  "quota_exceeded",
  "reconciliation_required",
]);
const GENERIC_INTERNAL_MESSAGE =
  "Internal MCP error. The original message is logged on the MCP server stderr.";
// Errors thrown locally with one of these markers carry messages we
// constructed ourselves (no upstream content, no env values, no stack frames)
// and are safe to forward to the LLM unredacted. The marker is stripped from
// the user-visible text. Anything without a marker gets the generic redacted
// message in errorResult.
export const MCP_RATE_LIMIT_MARKER = "[mcp.rate_limit]";
export const MCP_SCHEMA_VIOLATION_MARKER = "[mcp.schema_violation]";
const SAFE_MARKERS = [MCP_RATE_LIMIT_MARKER, MCP_SCHEMA_VIOLATION_MARKER] as const;

export function jsonResult(
  structuredContent: Record<string, unknown>,
  longField?: LongStringField,
): CallToolResult {
  const sanitized = sanitizeRecord(structuredContent, longField);
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(sanitized, null, 2),
      },
    ],
    structuredContent: sanitized,
  };
}

function formatShipmailError(error: ShipmailError): string {
  const parts: string[] = [];
  const isSafeMessage =
    !error.outcomeUnknown &&
    error.status !== 503 &&
    error.type !== undefined &&
    SAFE_ERROR_TYPES.has(error.type);
  if (error.outcomeUnknown) {
    parts.push(
      "Shipmail could not confirm the outcome. Check the original operation before submitting it again.",
    );
  } else if (error.status === 503) {
    parts.push("Shipmail is temporarily unavailable. Check https://status.shipmail.to.");
  } else if (isSafeMessage) {
    parts.push(sanitizeString(error.message, MAX_ERROR_MESSAGE_LENGTH));
  } else {
    parts.push("Shipmail request failed. Contact Shipmail support if the problem continues.");
  }
  if (
    !error.outcomeUnknown &&
    error.retryAfter !== undefined &&
    Number.isSafeInteger(Math.ceil(error.retryAfter)) &&
    error.retryAfter >= 0
  ) {
    parts.push(`retry_after=${Math.ceil(error.retryAfter)} seconds`);
  }
  if (error.type && (isSafeMessage || error.type === "internal_error"))
    parts.push(`type=${error.type}`);
  if (error.status !== undefined) parts.push(`status=${error.status}`);
  if (error.code && (isSafeMessage || error.code === "service_unavailable")) {
    parts.push(`code=${sanitizeString(error.code, 64)}`);
  }
  if (error.requestId && /^req_[a-zA-Z0-9_-]{1,100}$/.test(error.requestId)) {
    parts.push(`request_id=${error.requestId}`);
  }
  // The tracking row an interrupted send left behind. Without it the agent is
  // told to reconcile and given nothing to reconcile against.
  if (error instanceof ReconciliationRequiredError && error.messageId) {
    parts.push(`message_id=${sanitizeString(error.messageId, 200)}`);
  }
  const permissionUrl =
    isSafeMessage && error.code === "insufficient_scope"
      ? permissionRequestUrl(error.message)
      : null;
  if (permissionUrl) parts.push(`permission_url=${permissionUrl}`);
  // A refusal the organization owner can lift in Shipmail. The agent passes the link to the person
  // and retries once the owner confirmed; it never pays itself.
  const actionUrl = isSafeMessage ? safeActionUrl(error.actionUrl) : null;
  if (actionUrl) {
    if (error.reason) parts.push(`reason=${sanitizeString(error.reason, 64)}`);
    parts.push(`action_url=${actionUrl}`);
    parts.push("Send action_url to the organization owner; do not pay or choose a plan yourself.");
  }
  // The limit that refused the request, so the agent can say what is full without parsing prose.
  if (isSafeMessage && error.limit) {
    parts.push(
      `limit=${JSON.stringify({
        resource: sanitizeString(error.limit.resource, 64),
        used: error.limit.used,
        limit: error.limit.limit,
        scope: sanitizeString(error.limit.scope, 16),
      })}`,
    );
  }
  const details = isSafeMessage ? errorDetails(error) : undefined;
  if (details?.length) {
    if (error instanceof ValidationError) {
      const fields = details
        .map((detail) => sanitizeString(detail.field, 100))
        .filter((field) => field.length > 0)
        .slice(0, 25)
        .join(", ");
      if (fields.length > 0) parts.push(`fields=${fields}`);
    }
    const codes = [
      ...new Set(
        details.flatMap((detail) =>
          typeof detail.code === "string" && DETAIL_CODE.test(detail.code) ? [detail.code] : [],
        ),
      ),
    ].slice(0, 25);
    if (codes.length > 0) parts.push(`codes=${codes.join(",")}`);
  }
  return parts.join(" | ");
}

const DETAIL_CODE = /^[a-z0-9_.-]{1,64}$/i;

function errorDetails(error: ShipmailError): readonly ErrorDetail[] | undefined {
  if (
    error instanceof ValidationError ||
    error instanceof ConflictError ||
    error instanceof RateLimitError ||
    error instanceof QuotaExceededError
  ) {
    return error.details;
  }
  return undefined;
}

// The server ends an insufficient_scope message with the link a person opens to grant the scope.
// It is printed on its own so the message length cap cannot cut it.
function permissionRequestUrl(message: string): string | null {
  const match = /https:\/\/\S+$/.exec(message.trim());
  if (!match) return null;
  let parsed: URL;
  try {
    parsed = new URL(match[0]);
  } catch {
    return null;
  }
  const target = parsed.searchParams.get("to");
  if (
    parsed.origin !== "https://shipmail.to" ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== "/open" ||
    !target?.startsWith("/developer/")
  )
    return null;
  return sanitizeString(parsed.href, 1000);
}

function safeActionUrl(value: string | undefined): string | null {
  if (!value) return null;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }
  if (
    parsed.origin !== "https://shipmail.to" ||
    parsed.username ||
    parsed.password ||
    !["/billing", "/domains/review"].includes(parsed.pathname)
  )
    return null;
  return sanitizeString(parsed.href, 500);
}

function safeMarkerStrip(message: string): string | null {
  for (const marker of SAFE_MARKERS) {
    if (message.startsWith(marker)) {
      return message.slice(marker.length).trim();
    }
  }
  return null;
}

export function errorResult(error: unknown): CallToolResult {
  let text: string;
  if (error instanceof ShipmailError) {
    text = formatShipmailError(error);
  } else if (error instanceof Error && safeMarkerStrip(error.message) !== null) {
    // Surface our own MCP-constructed error text (rate limits, schema
    // violations) without redaction.
    text = sanitizeString(safeMarkerStrip(error.message) ?? "", MAX_ERROR_MESSAGE_LENGTH);
  } else {
    // Any other thrown value (including bare Error) is treated as untrusted:
    // its message can leak file paths, env values, or third-party error text
    // into LLM context. Log details for the operator and return a generic
    // message to the LLM.
    if (error instanceof Error) {
      process.stderr.write(
        `${JSON.stringify({
          tool: "mcp_internal_error",
          name: error.name,
          message: sanitizeString(error.message, MAX_ERROR_MESSAGE_LENGTH),
        })}\n`,
      );
    } else {
      process.stderr.write(
        `${JSON.stringify({
          tool: "mcp_internal_error",
          message: sanitizeString(String(error), MAX_ERROR_MESSAGE_LENGTH),
        })}\n`,
      );
    }
    text = GENERIC_INTERNAL_MESSAGE;
  }

  return {
    content: [{ type: "text", text }],
    isError: true,
  };
}

export type ResourceContents = {
  contents: Array<{ uri: string; mimeType: "application/json"; text: string }>;
};

export function asTextResource(uri: string, value: unknown): ResourceContents {
  return {
    contents: [
      {
        uri,
        mimeType: "application/json",
        text: JSON.stringify(sanitizeValue(value), null, 2),
      },
    ],
  };
}
