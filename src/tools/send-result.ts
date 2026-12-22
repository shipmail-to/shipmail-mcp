import {
  type HeldMessage,
  isHeldMessage,
  isMessageBatchItemError,
  type Message,
  type MessageBatch,
  type SendMessageParams,
  ValidationError,
} from "shipmail";
import type { z } from "zod/v4";

import type { sendMessageInputSchema } from "../schemas.js";

export const HELD_SEND_RULES =
  "If the key holds email to outside addresses for review and a recipient is outside the organization's domains, the result has held_message and nothing is sent: tell the user a person must send it. Held sends refuse scheduled_at and headers.";

type SendMessageToolArgs = Omit<z.infer<typeof sendMessageInputSchema>, "idempotency_key">;

// The input schema guarantees either a template or a subject; this narrows it to the SDK's union.
export function toSendMessageParams(args: SendMessageToolArgs): SendMessageParams {
  const { template, subject, html, text, ...rest } = args;
  if (template !== undefined) return { ...rest, template };
  if (subject === undefined) {
    throw new ValidationError("subject is required unless template is set.");
  }
  return { ...rest, subject, html, text };
}

// A held send went nowhere: lead with a notice so no reader takes the draft for a sent email.
export function sendResult(
  result: Message | HeldMessage,
): { readonly message: Message } | { readonly notice: string; readonly held_message: HeldMessage } {
  if (!isHeldMessage(result)) return { message: result };
  return {
    notice: `Not sent: held for review as draft ${result.draft_id} in mailbox ${result.mailbox_id}. Outside recipients: ${result.external_recipients.join(", ")}. A person must review and send it from Shipmail.`,
    held_message: result,
  };
}

// One line per item with its actual status, so no reader takes a held, refused or suppressed item
// for a sent email.
export function batchResult(batch: MessageBatch) {
  const lines = batch.data.map((item, index) => {
    if (isMessageBatchItemError(item)) {
      return `${index}: refused (${item.status} ${item.error.type}): ${item.error.message}`;
    }
    if (isHeldMessage(item)) {
      return `${index}: not sent, held for review as draft ${item.draft_id} in mailbox ${item.mailbox_id}`;
    }
    // A reused client_reference returns the stored message, which may be suppressed or failed.
    return `${index}: ${item.status}, message ${item.id}`;
  });
  return {
    notice: [`Batch ${batch.batch_id}:`, ...lines].join("\n"),
    batch_id: batch.batch_id,
    data: batch.data,
  };
}
