import type { EmbeddedResource } from "@modelcontextprotocol/server";
import { NotFoundError, type UpdateInboxThreadAttentionParams, ValidationError } from "shipmail";

import { toInboxMessageSummaries } from "../inbox-summaries.js";
import {
  acknowledgmentOutputSchema,
  deleteInboxMessageInputSchema,
  getMailboxInboxMessageInputSchema,
  getMailboxInboxThreadInputSchema,
  inboxAttachmentContentOutputSchema,
  inboxFullMessageSchema,
  inboxMessageActionOutputSchema,
  inboxMessageOutputSchema,
  inboxMessageRawOutputSchema,
  inboxMessageSecurityReviewOutputSchema,
  inboxMessageSummariesOutputSchema,
  inboxThreadAttentionOutputSchema,
  inboxThreadOutputSchema,
  inboxThreadsOutputSchema,
  listMailboxInboxMessagesInputSchema,
  listMailboxInboxThreadsInputSchema,
  messageOutputSchema,
  moveInboxMessageInputSchema,
  readMailboxInboxAttachmentInputSchema,
  readMailboxInboxMessageRawInputSchema,
  releaseMailboxInboxMessageSecurityInputSchema,
  replyToInboxMessageInputSchema,
  replyToInboxThreadInputSchema,
  updateInboxMessageInputSchema,
  updateInboxThreadAttentionInputSchema,
} from "../schemas.js";
import {
  attachmentResourceUri,
  decodeTextAttachment,
  isTextAttachment,
  MAX_MCP_ATTACHMENT_BYTES,
  MAX_MCP_ATTACHMENT_TEXT_BYTES,
  mayHoldDocumentText,
  normalizeAttachmentContentType,
  withinResponseBudget,
} from "./attachment-content.js";
import { type ToolContext, ToolOutput } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

const TEXT_ATTACHMENT_OVER_BUDGET =
  "Text attachment exceeds the MCP response budget after JSON encoding.";

export function registerInboxTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_mailbox_inbox_messages",
    title: "List Mailbox Inbox Messages",
    description:
      "Message summaries. Without folder, Junk is included. search_index_incomplete: text filters may miss matches.",
    inputSchema: listMailboxInboxMessagesInputSchema,
    outputSchema: inboxMessageSummariesOutputSchema,
    run: async (args) => {
      const params: {
        folder_id?: string;
        folder_role?: typeof args.folder_role;
        search_text?: string;
        from?: string;
        to?: string;
        subject?: string;
        has_attachment?: boolean;
        cursor?: string;
        after?: string;
        before?: string;
        limit: number;
        has_keyword?: typeof args.has_keyword;
        not_keyword?: typeof args.not_keyword;
        unread?: boolean;
      } = { limit: args.limit };
      if (args.folder_id !== undefined) params.folder_id = args.folder_id;
      if (args.folder_role !== undefined) params.folder_role = args.folder_role;
      if (args.search_text !== undefined) params.search_text = args.search_text;
      if (args.from !== undefined) params.from = args.from;
      if (args.to !== undefined) params.to = args.to;
      if (args.subject !== undefined) params.subject = args.subject;
      if (args.has_attachment !== undefined) params.has_attachment = args.has_attachment;
      if (args.cursor !== undefined) params.cursor = args.cursor;
      if (args.after !== undefined) params.after = args.after;
      if (args.before !== undefined) params.before = args.before;
      if (args.has_keyword !== undefined) params.has_keyword = args.has_keyword;
      if (args.not_keyword !== undefined) params.not_keyword = args.not_keyword;
      if (args.unread !== undefined) params.unread = args.unread;
      return {
        inbox_messages: toInboxMessageSummaries(
          await client.mailboxes.listInboxMessages(args.id, params),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_get_mailbox_inbox_thread",
    title: "Get Mailbox Inbox Thread",
    description:
      "Full thread messages. thread_id takes a conversation ID. version is the reply draft's expected_version.",
    inputSchema: getMailboxInboxThreadInputSchema,
    outputSchema: inboxThreadOutputSchema,
    run: async ({ id, thread_id }) => ({
      inbox_thread: await client.mailboxes.getInboxThread(id, thread_id),
    }),
  });

  defineTool({
    name: "shipmail_get_mailbox_inbox_message",
    title: "Get Mailbox Inbox Message",
    description: "Fetch one exact JMAP inbox message.",
    inputSchema: getMailboxInboxMessageInputSchema,
    outputSchema: inboxMessageOutputSchema,
    run: async ({ id, message_id }) => ({
      inbox_message: await client.mailboxes.getInboxMessage(id, message_id),
    }),
  });

  defineTool({
    name: "shipmail_release_mailbox_inbox_message_security",
    title: "Release Held Inbox Message",
    description:
      "Pass the security.content_sha256 the reviewer inspected. A changed message returns a conflict.",
    inputSchema: releaseMailboxInboxMessageSecurityInputSchema,
    outputSchema: inboxMessageSecurityReviewOutputSchema,
    idempotentHint: true,
    run: async ({ id, message_id, decision, reason, expected_content_sha256 }) => ({
      security_review: await client.mailboxes.releaseInboxMessageSecurity(id, message_id, {
        decision,
        reason,
        expected_content_sha256,
      }),
    }),
  });

  defineTool({
    name: "shipmail_read_mailbox_inbox_attachment",
    title: "Read Mailbox Inbox Attachment",
    description:
      "Read attachment.text from PDF, DOCX, XLSX or PPTX files up to 10 MB or text files up to 3 MB. Other files are embedded up to 3 MB.",
    inputSchema: readMailboxInboxAttachmentInputSchema,
    outputSchema: inboxAttachmentContentOutputSchema,
    longField: { path: ["attachment", "text"], maxLength: MAX_MCP_ATTACHMENT_BYTES },
    run: async ({ id, message_id, part_id }) => {
      const message = inboxFullMessageSchema.parse(
        await client.mailboxes.getInboxMessage(id, message_id),
      );
      const attachment = message.attachments.find((candidate) => candidate.part_id === part_id);
      if (!attachment) {
        throw new NotFoundError(`Attachment part ${part_id} was not found on this message.`);
      }
      const content = {
        object: "inbox_attachment_content" as const,
        mailbox_id: id,
        message_id: message.id,
        part_id: attachment.part_id,
        blob_id: attachment.blob_id,
        name: attachment.name,
        content_type: attachment.content_type,
      };
      if (
        mayHoldDocumentText(attachment.content_type, attachment.name) &&
        attachment.size <= MAX_MCP_ATTACHMENT_TEXT_BYTES
      ) {
        // A file Shipmail cannot read, a scan with no text layer, and a plain text file sent
        // as application/octet-stream go on as a file below.
        const read = await client.mailboxes
          .readInboxAttachmentText(id, {
            blob_id: attachment.blob_id,
            message_id: message.id,
          })
          .catch((error: unknown) => {
            if (error instanceof ValidationError) return null;
            throw error;
          });
        if (read && read.format !== "text" && read.text !== "") {
          return withinResponseBudget(
            {
              attachment: {
                ...content,
                size: attachment.size,
                text: read.text,
                ...(read.truncated ? { text_truncated: true } : {}),
              },
            },
            TEXT_ATTACHMENT_OVER_BUDGET,
          );
        }
      }
      if (attachment.size > MAX_MCP_ATTACHMENT_BYTES) {
        throw new ValidationError("Attachment exceeds the MCP read limit of 3 MB.");
      }

      const bytes = await client.mailboxes.downloadInboxAttachment(id, {
        blob_id: attachment.blob_id,
        message_id: message.id,
        name: attachment.name ?? undefined,
      });
      if (bytes.byteLength > MAX_MCP_ATTACHMENT_BYTES) {
        throw new ValidationError("Attachment exceeds the MCP read limit of 3 MB.");
      }
      // Clients such as Claude Code show only structuredContent, so text goes in the
      // attachment object. jsonResult sanitizes it like any other tool output.
      const text = decodeTextAttachment(bytes, attachment.content_type);
      if (text !== null) {
        return withinResponseBudget(
          { attachment: { ...content, size: bytes.byteLength, text } },
          TEXT_ATTACHMENT_OVER_BUDGET,
        );
      }
      const resource: EmbeddedResource = {
        type: "resource",
        resource: {
          uri: attachmentResourceUri(id, message.id, attachment.part_id),
          mimeType: isTextAttachment(attachment.content_type)
            ? "application/octet-stream"
            : normalizeAttachmentContentType(attachment.content_type),
          blob: Buffer.from(bytes).toString("base64"),
        },
        annotations: { audience: ["assistant"], priority: 1 },
      };
      return new ToolOutput({ attachment: { ...content, size: bytes.byteLength } }, (result) => ({
        ...result,
        content: [...result.content, resource],
      }));
    },
  });

  defineTool({
    name: "shipmail_read_mailbox_inbox_message_raw",
    title: "Read Raw Inbox Message",
    description: "Raw MIME source. Max 3 MB.",
    inputSchema: readMailboxInboxMessageRawInputSchema,
    outputSchema: inboxMessageRawOutputSchema,
    longField: { path: ["raw_message", "text"], maxLength: MAX_MCP_ATTACHMENT_BYTES },
    run: async ({ id, message_id }) => {
      const bytes = await client.mailboxes.downloadInboxMessageRaw(id, message_id);
      if (bytes.byteLength > MAX_MCP_ATTACHMENT_BYTES) {
        throw new ValidationError("Message exceeds the MCP read limit of 3 MB.");
      }
      return withinResponseBudget(
        {
          raw_message: {
            object: "inbox_message_raw",
            mailbox_id: id,
            message_id,
            size: bytes.byteLength,
            text: new TextDecoder().decode(bytes),
          },
        },
        "Message exceeds the MCP response budget after JSON encoding.",
      );
    },
  });

  defineTool({
    name: "shipmail_list_mailbox_inbox_threads",
    title: "List Inbox Attention Queue",
    description:
      "Thread attention states, oldest first, needs_reply by default. Reads the database, so it stays complete during a search index rebuild.",
    inputSchema: listMailboxInboxThreadsInputSchema,
    outputSchema: inboxThreadsOutputSchema,
    run: async ({ id, ...params }) => ({
      inbox_threads: await client.mailboxes.listInboxThreads(id, params),
    }),
  });

  defineTool({
    name: "shipmail_update_inbox_thread_attention",
    title: "Update Inbox Thread Attention",
    description:
      "Mark done, reopen, track a reply (waiting_on_them), schedule a follow-up, or assign (assigned_member_id alone, null unassigns). Others need the current version.",
    inputSchema: updateInboxThreadAttentionInputSchema,
    outputSchema: inboxThreadAttentionOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, thread_id, assigned_member_id, expected_version, ...workflow } =
        stripIdempotencyKey(args);
      // The input schema allows an assignment alone, or a workflow change with a version.
      const params: UpdateInboxThreadAttentionParams =
        assigned_member_id !== undefined
          ? { assigned_member_id }
          : { ...workflow, expected_version: expected_version ?? 0 };
      return {
        inbox_thread_attention: await client.mailboxes.updateInboxThreadAttention(
          id,
          thread_id,
          params,
          mutationOptions(args),
        ),
      };
    },
  });
}

export function registerInboxActionTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_reply_to_inbox_message",
    title: "Reply To Inbox Message",
    description: "Reply to an inbox message.",
    inputSchema: replyToInboxMessageInputSchema,
    outputSchema: messageOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, message_id, ...rest } = stripIdempotencyKey(args);
      return {
        message: await client.mailboxes.replyToInboxMessage(
          id,
          message_id,
          rest,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_reply_to_inbox_thread",
    title: "Reply To Inbox Thread",
    description: "Reply to an inbox thread.",
    inputSchema: replyToInboxThreadInputSchema,
    outputSchema: messageOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, thread_id, ...rest } = stripIdempotencyKey(args);
      return {
        message: await client.mailboxes.replyToInboxThread(
          id,
          thread_id,
          rest,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_update_inbox_message",
    title: "Update Inbox Message",
    description: "Set read or starred.",
    inputSchema: updateInboxMessageInputSchema,
    outputSchema: inboxMessageActionOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const params: { read?: boolean; starred?: boolean } = {};
      if (args.read !== undefined) params.read = args.read;
      if (args.starred !== undefined) params.starred = args.starred;
      return {
        inbox_message_action: await client.mailboxes.updateInboxMessage(
          args.id,
          args.message_id,
          params,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_move_inbox_message",
    title: "Move Inbox Message",
    description: "Move to a system role or custom folder.",
    inputSchema: moveInboxMessageInputSchema,
    outputSchema: inboxMessageActionOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const params: {
        from_folder_id?: string;
        target_role?: typeof args.target_role;
        target_folder_id?: string;
      } = {};
      if (args.from_folder_id !== undefined) params.from_folder_id = args.from_folder_id;
      if (args.target_role !== undefined) params.target_role = args.target_role;
      if (args.target_folder_id !== undefined) params.target_folder_id = args.target_folder_id;
      return {
        inbox_message_action: await client.mailboxes.moveInboxMessage(
          args.id,
          args.message_id,
          params,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_delete_inbox_message",
    title: "Delete Inbox Message",
    description: "Only in Trash or Junk.",
    inputSchema: deleteInboxMessageInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      await client.mailboxes.deleteInboxMessage(args.id, args.message_id, mutationOptions(args));
      return { result: { ok: true, id: args.message_id } };
    },
  });
}
