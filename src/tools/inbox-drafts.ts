import {
  acknowledgmentOutputSchema,
  createInboxDraftInputSchema,
  createInboxReplyDraftInputSchema,
  deleteInboxDraftInputSchema,
  deleteInboxReplyDraftInputSchema,
  getInboxDraftInputSchema,
  getInboxReplyDraftInputSchema,
  inboxDraftOutputSchema,
  inboxReplyDraftListOutputSchema,
  inboxReplyDraftOutputSchema,
  inboxReplyDraftSendOutputSchema,
  inboxReplyDraftWriteOutputSchema,
  listInboxReplyDraftsInputSchema,
  sendInboxReplyDraftInputSchema,
  updateInboxDraftInputSchema,
  updateInboxReplyDraftInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

const REPLY_DRAFT_HTML_RULES =
  "HTML: p, br, strong, b, em, i, u, s, a, ul, ol, li, blockquote, code, pre, h2, h3, mark, styled span, cid: images. h1 becomes h2. script, style, textarea, option, noscript, title and head are dropped with their text. Other tags, such as tables, become paragraphs, listed in removed_formatting. No <p><br></p> spacers. html alone derives text.";

export function registerInboxDraftTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_create_draft",
    title: "Save New Email Draft",
    description: `Save a new email, not a reply, in Drafts. Saving sends nothing; MCP cannot send it. ${REPLY_DRAFT_HTML_RULES}`,
    inputSchema: createInboxDraftInputSchema,
    outputSchema: inboxDraftOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, ...params } = stripIdempotencyKey(args);
      return {
        inbox_draft: await client.mailboxes.createInboxDraft(id, params, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_get_draft",
    title: "Get New Email Draft",
    description: "Read a new-message draft. File ids keep files in an update.",
    inputSchema: getInboxDraftInputSchema,
    outputSchema: inboxDraftOutputSchema,
    run: async ({ id, draft_id }) => ({
      inbox_draft: await client.mailboxes.getInboxDraft(id, draft_id),
    }),
  });

  defineTool({
    name: "shipmail_delete_draft",
    title: "Delete New Email Draft",
    description: "Conflict while sending, scheduled, or open in the composer.",
    inputSchema: deleteInboxDraftInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      await client.mailboxes.deleteInboxDraft(args.id, args.draft_id, mutationOptions(args));
      return { result: { ok: true, id: args.draft_id } };
    },
  });

  defineTool({
    name: "shipmail_update_draft",
    title: "Correct New Email Draft",
    description: `text or html replaces the body; attachments replaces files. ${REPLY_DRAFT_HTML_RULES}`,
    inputSchema: updateInboxDraftInputSchema,
    outputSchema: inboxDraftOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, draft_id: draftId, ...params } = stripIdempotencyKey(args);
      return {
        inbox_draft: await client.mailboxes.updateInboxDraft(
          id,
          draftId,
          params,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_create_inbox_reply_draft",
    title: "Create Safe Inbox Reply Draft",
    description: `expected_version is the version field of the inbox thread read. Recipients are derived. Sends nothing. Without replies, follows up the last sent message; refused if it bounced. ${REPLY_DRAFT_HTML_RULES}`,
    inputSchema: createInboxReplyDraftInputSchema,
    outputSchema: inboxReplyDraftWriteOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, thread_id, ...params } = stripIdempotencyKey(args);
      return {
        inbox_reply_draft: await client.mailboxes.createInboxReplyDraft(
          id,
          thread_id,
          params,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_list_inbox_reply_drafts",
    title: "List Inbox Reply Drafts",
    description: "All reply drafts of a conversation, newest first, max 100.",
    inputSchema: listInboxReplyDraftsInputSchema,
    outputSchema: inboxReplyDraftListOutputSchema,
    run: async ({ id, thread_id }) => ({
      inbox_reply_drafts: await client.mailboxes.listInboxReplyDrafts(id, thread_id),
    }),
  });

  defineTool({
    name: "shipmail_get_inbox_reply_draft",
    title: "Get Inbox Reply Draft",
    description: "Read a reply draft.",
    inputSchema: getInboxReplyDraftInputSchema,
    outputSchema: inboxReplyDraftOutputSchema,
    run: async ({ id, thread_id, draft_id }) => ({
      inbox_reply_draft: await client.mailboxes.getInboxReplyDraft(id, thread_id, draft_id),
    }),
  });

  defineTool({
    name: "shipmail_update_inbox_reply_draft",
    title: "Update Inbox Reply Draft",
    description: `Edit a reply draft in status draft. Body stays without html and text. Conflict if not draft, Assistant-owned, or the thread moved: then read it and create a new draft. ${REPLY_DRAFT_HTML_RULES}`,
    inputSchema: updateInboxReplyDraftInputSchema,
    outputSchema: inboxReplyDraftWriteOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, thread_id, draft_id, ...params } = stripIdempotencyKey(args);
      return {
        inbox_reply_draft: await client.mailboxes.updateInboxReplyDraft(
          id,
          thread_id,
          draft_id,
          params,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_delete_inbox_reply_draft",
    title: "Delete Inbox Reply Draft",
    description: "Conflict for sending, sent or Assistant drafts.",
    inputSchema: deleteInboxReplyDraftInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      await client.mailboxes.deleteInboxReplyDraft(
        args.id,
        args.thread_id,
        args.draft_id,
        mutationOptions(args),
      );
      return { result: { ok: true, id: args.draft_id } };
    },
  });

  defineTool({
    name: "shipmail_send_inbox_reply_draft",
    title: "Send Approved Inbox Reply Draft",
    description: "Pass expected_content_sha256 of the draft the user approved.",
    inputSchema: sendInboxReplyDraftInputSchema,
    outputSchema: inboxReplyDraftSendOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      inbox_reply_draft_send: await client.mailboxes.sendInboxReplyDraft(
        args.id,
        args.thread_id,
        args.draft_id,
        {
          ...mutationOptions(args),
          expectedContentSha256: args.expected_content_sha256,
          archive: args.archive,
        },
      ),
    }),
  });
}
