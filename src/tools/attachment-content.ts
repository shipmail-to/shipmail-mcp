import { ValidationError } from "shipmail";

import { errorResult } from "../result.js";
import { ToolOutput } from "./define-tool.js";

const MEDIA_TYPE_PATTERN = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,126}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,126}$/i;
const CHARSET_PARAMETER_PATTERN =
  /(?:^|;)\s*charset\s*=\s*(?:"([a-z0-9][a-z0-9._-]{0,39})"|([a-z0-9][a-z0-9._-]{0,39}))(?:\s*;|$)/i;
// Base64 expands bytes by one third. Keep enough headroom for the hosted
// response limit, the JSON-RPC envelope, and attachment metadata.
export const MAX_MCP_ATTACHMENT_BYTES = 3 * 1024 * 1024;
// The size a maximum binary attachment already produces as base64, plus envelope
// headroom. Decoded text appears twice in a result (content and structuredContent),
// each JSON-escaped, so it is checked against this after serialization.
const MAX_MCP_ATTACHMENT_RESPONSE_BYTES = Math.ceil((MAX_MCP_ATTACHMENT_BYTES * 4) / 3) + 64 * 1024;

export function normalizeAttachmentContentType(contentType: string): string {
  const mediaType = contentType.split(";", 1)[0]?.trim().toLowerCase();
  return mediaType && MEDIA_TYPE_PATTERN.test(mediaType) ? mediaType : "application/octet-stream";
}

// The API's limit for GET /mailboxes/{id}/inbox/attachments/text.
export const MAX_MCP_ATTACHMENT_TEXT_BYTES = 10 * 1024 * 1024;
const TEXT_EXTRACTION_MEDIA_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

// Mail clients often send these files as application/octet-stream, with or without a file
// extension, so a file declared with that type is tried too. The API refuses one it cannot read.
export function mayHoldDocumentText(contentType: string, name: string | null): boolean {
  return (
    TEXT_EXTRACTION_MEDIA_TYPES.has(normalizeAttachmentContentType(contentType)) ||
    /^\s*application\/octet-stream\s*(?:;|$)/i.test(contentType) ||
    /\.(?:pdf|docx|xlsx|pptx)$/i.test(name ?? "")
  );
}

export function isTextAttachment(contentType: string): boolean {
  return normalizeAttachmentContentType(contentType).startsWith("text/");
}

export function decodeTextAttachment(bytes: Uint8Array, contentType: string): string | null {
  if (!isTextAttachment(contentType)) return null;

  const charset = contentType.match(CHARSET_PARAMETER_PATTERN)?.slice(1).find(Boolean) ?? "utf-8";
  try {
    return new TextDecoder(charset, { fatal: true }).decode(bytes);
  } catch {
    // Preserve bytes as a binary resource when the declared charset is unsupported
    // or the content is not valid in that charset. Do not silently replace bytes.
    return null;
  }
}

export function attachmentResourceUri(
  mailboxId: string,
  messageId: string,
  partId: string,
): string {
  return `shipmail://mailboxes/${encodeURIComponent(mailboxId)}/inbox/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(partId)}`;
}

/**
 * Refuses text that no longer fits once serialized: quotes, backslashes and control characters
 * expand when escaped, and a truncated answer would look whole.
 */
export function withinResponseBudget(
  structuredContent: Readonly<Record<string, unknown>>,
  overBudget: string,
): ToolOutput {
  return new ToolOutput(structuredContent, (result) =>
    Buffer.byteLength(JSON.stringify(result), "utf8") > MAX_MCP_ATTACHMENT_RESPONSE_BYTES
      ? errorResult(new ValidationError(overBudget))
      : result,
  );
}
