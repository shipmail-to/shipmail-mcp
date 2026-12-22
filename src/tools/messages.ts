import { type ListMessagesParams, type ListThreadsParams, ValidationError } from "shipmail";

import { ATTACHMENT_COMPOSER_RESOURCE_URI } from "../attachment-component.js";
import {
  acknowledgmentOutputSchema,
  attachmentComposerOutputSchema,
  calendarInvitationResponseOutputSchema,
  composeMessageWithFileInputSchema,
  getByIdInputSchema,
  getScheduledMessageInputSchema,
  getThreadInputSchema,
  idempotentByIdInputSchema,
  listMessageAnalyticsInputSchema,
  listMessagesInputSchema,
  listScheduledMessagesInputSchema,
  listThreadsInputSchema,
  messageAnalyticsOutputSchema,
  messageBatchOutputSchema,
  messageOutputSchema,
  messagesOutputSchema,
  prepareStagedAttachmentUploadInputSchema,
  replyToMessageInputSchema,
  replyToThreadInputSchema,
  respondToInvitationInputSchema,
  scheduledMessageOutputSchema,
  scheduledMessagesOutputSchema,
  sendMessageBatchInputSchema,
  sendMessageInputSchema,
  sendResultOutputSchema,
  stagedAttachmentUploadPreparationOutputSchema,
  threadMessagesOutputSchema,
  threadsOutputSchema,
  updateScheduledMessageInputSchema,
} from "../schemas.js";
import { type ToolContext, withMeta } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";
import { batchResult, HELD_SEND_RULES, sendResult, toSendMessageParams } from "./send-result.js";

export function registerMessageTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_messages",
    title: "List Messages",
    description: "By mailbox_id, client_reference or batch_id.",
    inputSchema: listMessagesInputSchema,
    outputSchema: messagesOutputSchema,
    run: async (args) => {
      // The input schema already requires one of the three filters.
      const { mailbox_id, client_reference, batch_id } = args;
      let params: ListMessagesParams;
      if (mailbox_id) params = { ...args, mailbox_id };
      else if (client_reference) params = { ...args, client_reference };
      else if (batch_id) params = { ...args, batch_id };
      else throw new ValidationError("Provide mailbox_id, client_reference or batch_id.");
      return client.messages.list(params);
    },
  });

  defineTool({
    name: "shipmail_list_message_analytics",
    title: "List Message Analytics",
    description: "Analytics-safe message list, updated_at order. No bodies or subjects.",
    inputSchema: listMessageAnalyticsInputSchema,
    outputSchema: messageAnalyticsOutputSchema,
    run: async (args) => client.messages.listAnalytics(args),
  });

  defineTool({
    name: "shipmail_get_message",
    title: "Get Message",
    description: "Fetch one message by ID.",
    inputSchema: getByIdInputSchema,
    outputSchema: messageOutputSchema,
    run: async ({ id }) => ({
      message: await client.messages.get(id),
    }),
  });

  defineTool({
    name: "shipmail_compose_message_with_file",
    title: "Compose Message With File",
    description: "Open a review card. Sends only after the user presses its button.",
    inputSchema: composeMessageWithFileInputSchema,
    outputSchema: attachmentComposerOutputSchema,
    _meta: {
      ui: { resourceUri: ATTACHMENT_COMPOSER_RESOURCE_URI },
      "openai/outputTemplate": ATTACHMENT_COMPOSER_RESOURCE_URI,
      "openai/widgetAccessible": true,
      "openai/fileParams": ["file"],
      "openai/toolInvocation/invoking": "Opening attachment review",
      "openai/toolInvocation/invoked": "Attachment ready for review",
    },
    run: async ({ file, scheduled_at }) => ({
      ready: true,
      filename: file.file_name ?? "Selected file",
      scheduled: scheduled_at !== undefined,
    }),
  });

  defineTool({
    name: "shipmail_prepare_staged_attachment_upload",
    title: "Prepare Staged Attachment Upload",
    description:
      "One-time upload URL, valid five minutes. POST the exact bytes with that Content-Type, then pass the sat_ ID. Only for a local file the user named; never show the URL.",
    inputSchema: prepareStagedAttachmentUploadInputSchema,
    outputSchema: stagedAttachmentUploadPreparationOutputSchema,
    _meta: {
      "openai/widgetAccessible": true,
    },
    run: async ({ mailbox_id, filename, content_type, size, sha256 }) => {
      const prepared = await client.mailboxes.prepareStagedAttachmentUpload(mailbox_id, {
        filename,
        content_type,
        size,
        sha256,
      });
      return withMeta(
        {
          prepared_upload: {
            mailbox_id: prepared.mailbox_id,
            filename: prepared.filename,
            content_type: prepared.content_type,
            size: prepared.size,
            sha256: prepared.sha256,
            upload_url: prepared.upload_url,
            upload_method: "POST",
            expires_at: prepared.expires_at,
          },
        },
        { upload_url: prepared.upload_url },
      );
    },
  });

  defineTool({
    name: "shipmail_send_message",
    title: "Send Message",
    description: `Give subject with html or text, or template. ${HELD_SEND_RULES}`,
    inputSchema: sendMessageInputSchema,
    outputSchema: sendResultOutputSchema,
    idempotentHint: true,
    _meta: {
      // The attachment review card calls this tool through window.openai.callTool after the
      // user presses its action button. Apps SDK hosts only permit widget-initiated calls to
      // tools that opt in, so without this the staged-attachment flow stops before sending.
      "openai/widgetAccessible": true,
    },
    run: async (args) =>
      sendResult(
        await client.messages.send(
          toSendMessageParams(stripIdempotencyKey(args)),
          mutationOptions(args),
        ),
      ),
  });

  defineTool({
    name: "shipmail_send_message_batch",
    title: "Send Message Batch",
    description:
      "1 to 50 sends with per-item results in order. Held or failed items are not sent: tell the user which.",
    inputSchema: sendMessageBatchInputSchema,
    outputSchema: messageBatchOutputSchema,
    idempotentHint: true,
    run: async (args) =>
      batchResult(
        await client.messages.sendBatch(
          { messages: args.messages.map(toSendMessageParams) },
          mutationOptions(args),
        ),
      ),
  });

  defineTool({
    name: "shipmail_list_scheduled_messages",
    title: "List Scheduled Messages",
    description:
      "include_held adds undo holds; include_cancelled adds follow-ups cancelled on reply.",
    inputSchema: listScheduledMessagesInputSchema,
    outputSchema: scheduledMessagesOutputSchema,
    run: async (params) => ({
      scheduled_messages: await client.scheduledMessages.list(params),
    }),
  });

  defineTool({
    name: "shipmail_get_scheduled_message",
    title: "Get Scheduled Message",
    description: "Get a scheduled message or undo hold.",
    inputSchema: getScheduledMessageInputSchema,
    outputSchema: scheduledMessageOutputSchema,
    run: async ({ id }) => ({
      scheduled_message: await client.scheduledMessages.get(id),
    }),
  });

  defineTool({
    name: "shipmail_update_scheduled_message",
    title: "Update Scheduled Message",
    description: "Before dispatch. cancel_if_replied alone, or recipients, subject and time.",
    inputSchema: updateScheduledMessageInputSchema,
    outputSchema: scheduledMessageOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, ...params } = stripIdempotencyKey(args);
      return {
        scheduled_message: await client.scheduledMessages.update(
          id,
          params.to && params.subject && params.scheduled_at
            ? {
                ...params,
                to: params.to,
                subject: params.subject,
                scheduled_at: params.scheduled_at,
              }
            : { cancel_if_replied: params.cancel_if_replied === true },
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_cancel_scheduled_message",
    title: "Cancel Scheduled Message",
    description: "Cancel before dispatch.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      await client.scheduledMessages.cancel(args.id, mutationOptions(args));
      return { result: { ok: true as const, id: args.id } };
    },
  });

  defineTool({
    name: "shipmail_reply_to_message",
    title: "Reply To Message",
    description: `Reply to a msg_ message. ${HELD_SEND_RULES}`,
    inputSchema: replyToMessageInputSchema,
    outputSchema: sendResultOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, ...rest } = stripIdempotencyKey(args);
      return sendResult(await client.messages.reply(id, rest, mutationOptions(args)));
    },
  });

  defineTool({
    name: "shipmail_respond_to_invitation",
    title: "Respond To Invitation",
    description: "Answer an invitation. Replies only when the organizer sent it.",
    inputSchema: respondToInvitationInputSchema,
    outputSchema: calendarInvitationResponseOutputSchema,
    idempotentHint: false,
    run: async (args) => ({
      invitation: await client.messages.respondToInvitation(args.id, {
        response: args.response,
      }),
    }),
  });

  defineTool({
    name: "shipmail_list_threads",
    title: "List Threads",
    description:
      "Thread summaries of a mailbox, or of the key's mailboxes with batch_id. Who has not replied to a batch: batch_id with attention_state [waiting_on_them]; it finds tracked conversations only.",
    inputSchema: listThreadsInputSchema,
    outputSchema: threadsOutputSchema,
    run: async (args) => {
      const { mailbox_id, batch_id, ...filters } = args;
      const params: ListThreadsParams | undefined = mailbox_id
        ? { ...filters, mailbox_id, batch_id }
        : batch_id
          ? { ...filters, batch_id }
          : undefined;
      if (!params) throw new ValidationError("Provide mailbox_id or batch_id.");
      return client.threads.list(params);
    },
  });

  defineTool({
    name: "shipmail_get_thread",
    title: "Get Thread",
    description: "Fetch a thread's messages by conversation_id or mail-server thread ID.",
    inputSchema: getThreadInputSchema,
    outputSchema: threadMessagesOutputSchema,
    run: async (args) => {
      const params: { mailbox_id: string; cursor?: string; limit: number } = {
        mailbox_id: args.mailbox_id,
        limit: args.limit,
      };
      if (args.cursor !== undefined) params.cursor = args.cursor;
      return client.threads.get(args.id, params);
    },
  });

  defineTool({
    name: "shipmail_reply_to_thread",
    title: "Reply To Thread",
    description: `Reply by conversation_id or mail-server thread ID. ${HELD_SEND_RULES}`,
    inputSchema: replyToThreadInputSchema,
    outputSchema: sendResultOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, ...rest } = stripIdempotencyKey(args);
      return sendResult(await client.threads.reply(id, rest, mutationOptions(args)));
    },
  });
}
