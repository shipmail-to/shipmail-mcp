import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";

import type {
  CallToolResult,
  EmbeddedResource,
  RegisteredTool,
  StandardSchemaWithJSON,
  ToolAnnotations,
  ToolCallback,
} from "@modelcontextprotocol/server";
import { McpServer } from "@modelcontextprotocol/server";
import {
  type CreateMailboxParams,
  type HeldMessage,
  type InviteMemberParams,
  isHeldMessage,
  isMessageBatchItemError,
  type ListMessagesParams,
  type ListThreadsParams,
  type Message,
  type MessageBatch,
  type MethodOptions,
  NotFoundError,
  type SendMessageParams,
  type ShipmailClient,
  ShipmailError,
  type SuppressionListReason,
  type SuppressionScope,
  type UpdateInboxThreadAttentionParams,
  ValidationError,
} from "shipmail";
import { z } from "zod/v4";

import { ATTACHMENT_COMPOSER_RESOURCE_URI } from "./attachment-component.js";
import { getMcpCapability } from "./capabilities.js";
import { toInboxMessageSummaries } from "./inbox-summaries.js";
import {
  assertCustomFoldersBelongToMailbox,
  assertExpectedPosition,
  findRuleOrThrow,
  insertRuleAt,
  loadMailboxRules,
  replaceRuleAt,
  saveMailboxRules,
  toMcpMailboxRule,
  withoutPositions,
  withPositions,
} from "./mailbox-rule-tools.js";
import { NEWSLETTER_ASSET_UPLOADER_RESOURCE_URI } from "./newsletter-asset-component.js";
import { openOutputSchema, withCachedJsonSchema } from "./output-schema.js";
import {
  errorResult,
  jsonResult,
  MCP_RATE_LIMIT_MARKER,
  MCP_SCHEMA_VIOLATION_MARKER,
} from "./result.js";
import type { LongStringField } from "./sanitize.js";
import {
  ackEventQueueEventsInputSchema,
  acknowledgmentOutputSchema,
  addSubscriberInputSchema,
  addSubscribersBatchInputSchema,
  addSuppressionInputSchema,
  attachmentComposerOutputSchema,
  audienceDesignOutputSchema,
  audienceFeedInputSchema,
  audienceFeedMutationInputSchema,
  audienceFeedOutputSchema,
  audienceOutputSchema,
  audiencesOutputSchema,
  automationByIdInputSchema,
  automationOutputSchema,
  automationRunOutputSchema,
  automationsOutputSchema,
  automationTestOutputSchema,
  autoReplyInputSchema,
  bookingLinkByIdInputSchema,
  bookingLinkOutputSchema,
  bookingLinksOutputSchema,
  bookingPageByIdInputSchema,
  bookingPageOutputSchema,
  bookingPageSlotsOutputSchema,
  bookingPagesOutputSchema,
  bookingSettingsOutputSchema,
  bookingsOutputSchema,
  calendarAvailabilityInputSchema,
  calendarAvailabilityOutputSchema,
  calendarEventMutationOutputSchema,
  calendarEventOutputSchema,
  calendarEventsOutputSchema,
  calendarInvitationResponseOutputSchema,
  composeMessageWithFileInputSchema,
  confirmationResendOutputSchema,
  createAudienceInputSchema,
  createAutomationInputSchema,
  createBookingLinkInputSchema,
  createBookingPageInputSchema,
  createCalendarEventInputSchema,
  createCustomerInputSchema,
  createdMailboxAppPasswordOutputSchema,
  createDomainInputSchema,
  createdSmtpCredentialOutputSchema,
  createEventQueueInputSchema,
  createInboxDraftInputSchema,
  createInboxReplyDraftInputSchema,
  createMailboxAliasInputSchema,
  createMailboxAppPasswordInputSchema,
  createMailboxFolderInputSchema,
  createMailboxForwardingInputSchema,
  createMailboxImportInputSchema,
  createMailboxInputSchema,
  createMailboxRuleInputSchema,
  createNewsletterDomainInputSchema,
  createNewsletterFlowEmailInputSchema,
  createNewsletterFlowInputSchema,
  createNewsletterFromChangelogInputSchema,
  createNewsletterInputSchema,
  createNewsletterSenderIdentityInputSchema,
  createReplyScanInputSchema,
  createSegmentInputSchema,
  createSmtpCredentialInputSchema,
  createTemplateInputSchema,
  createTransactionalDomainInputSchema,
  createTransactionalSenderInputSchema,
  createWebhookInputSchema,
  createWelcomeStepInputSchema,
  customerFieldsOutputSchema,
  customerOutputSchema,
  customersOutputSchema,
  deleteCalendarEventInputSchema,
  deleteInboxDraftInputSchema,
  deleteInboxMessageInputSchema,
  deleteInboxReplyDraftInputSchema,
  deleteMailboxAliasInputSchema,
  deleteMailboxFolderInputSchema,
  deleteMailboxForwardingInputSchema,
  deleteMailboxRuleInputSchema,
  deleteSegmentInputSchema,
  deleteWelcomeStepInputSchema,
  domainDnsRecordsOutputSchema,
  domainHealthOutputSchema,
  domainLogoOutputSchema,
  domainOutputSchema,
  domainSearchOutputSchema,
  domainsOutputSchema,
  eventQueueAckOutputSchema,
  eventQueueEventsOutputSchema,
  eventQueueOutputSchema,
  eventQueuesOutputSchema,
  getBookingPageSlotsInputSchema,
  getByIdInputSchema,
  getCalendarEventInputSchema,
  getInboxDraftInputSchema,
  getInboxReplyDraftInputSchema,
  getMailboxInboxMessageInputSchema,
  getMailboxInboxThreadInputSchema,
  getMailboxRuleInputSchema,
  getNewsletterDomainInputSchema,
  getNewsletterFlowStatsInputSchema,
  getNewsletterRecipientByEmailInputSchema,
  getNewsletterSenderIdentityInputSchema,
  getReplyScanInputSchema,
  getScheduledMessageInputSchema,
  getSegmentInputSchema,
  getSubscriberByEmailInputSchema,
  getSubscriberInputSchema,
  getThreadInputSchema,
  getTransactionalDomainInputSchema,
  getTransactionalSenderInputSchema,
  getWebhookDeliveryInputSchema,
  getWelcomeSequenceInputSchema,
  idempotentByIdInputSchema,
  idempotentTemplateByIdInputSchema,
  importOutputSchema,
  importScopedInputSchema,
  importsOutputSchema,
  inboxAttachmentContentOutputSchema,
  inboxDraftOutputSchema,
  inboxFullMessageSchema,
  inboxMessageActionOutputSchema,
  inboxMessageOutputSchema,
  inboxMessageRawOutputSchema,
  inboxMessageSecurityReviewOutputSchema,
  inboxMessageSummariesOutputSchema,
  inboxReplyDraftListOutputSchema,
  inboxReplyDraftOutputSchema,
  inboxReplyDraftSendOutputSchema,
  inboxReplyDraftWriteOutputSchema,
  inboxThreadAttentionOutputSchema,
  inboxThreadOutputSchema,
  inboxThreadsOutputSchema,
  injectSandboxInboundInputSchema,
  invitationOutputSchema,
  invitationsOutputSchema,
  inviteMemberInputSchema,
  listAudiencesInputSchema,
  listBookingLinksInputSchema,
  listBookingPagesInputSchema,
  listBookingsInputSchema,
  listCalendarEventsInputSchema,
  listCustomersInputSchema,
  listDomainsInputSchema,
  listEventQueueEventsInputSchema,
  listEventQueuesInputSchema,
  listInboxReplyDraftsInputSchema,
  listMailboxesInputSchema,
  listMailboxInboxMessagesInputSchema,
  listMailboxInboxThreadsInputSchema,
  listMembersInputSchema,
  listMessageAnalyticsInputSchema,
  listMessagesInputSchema,
  listNewsletterAssetsInputSchema,
  listNewsletterFlowRunsInputSchema,
  listNewsletterFlowsInputSchema,
  listNewsletterRecipientsInputSchema,
  listNewslettersInputSchema,
  listReplyScanResultsInputSchema,
  listScheduledMessagesInputSchema,
  listSegmentsInputSchema,
  listSmtpCredentialsInputSchema,
  listSubscribersInputSchema,
  listSuppressionsInputSchema,
  listTemplatesInputSchema,
  listTemplateVersionsInputSchema,
  listThreadsInputSchema,
  listTransactionalDomainsInputSchema,
  listTransactionalSendersInputSchema,
  listWebhookDeliveriesInputSchema,
  listWebhooksInputSchema,
  mailboxAliasListOutputSchema,
  mailboxAliasOutputSchema,
  mailboxAppPasswordsOutputSchema,
  mailboxDeliveryRoutingOutputSchema,
  mailboxesOutputSchema,
  mailboxExportOutputSchema,
  mailboxExportScopedInputSchema,
  mailboxFolderOutputSchema,
  mailboxFoldersOutputSchema,
  mailboxForwardingListOutputSchema,
  mailboxForwardingOutputSchema,
  mailboxIdentitiesOutputSchema,
  mailboxOutputSchema,
  mailboxRuleOutputSchema,
  mailboxRulesOutputSchema,
  memberMailboxAccessInputSchema,
  memberOutputSchema,
  membersOutputSchema,
  messageAnalyticsOutputSchema,
  messageBatchOutputSchema,
  messageOutputSchema,
  messagesOutputSchema,
  moveInboxMessageInputSchema,
  newsletterAssetOutputSchema,
  newsletterAssetsOutputSchema,
  newsletterAssetUploaderOutputSchema,
  newsletterAssetUploadPreparationOutputSchema,
  newsletterDomainByIdInputSchema,
  newsletterDomainOutputSchema,
  newsletterDomainsOutputSchema,
  newsletterFlowByIdInputSchema,
  newsletterFlowDetailSchema,
  newsletterFlowEmailSchema,
  newsletterFlowListOutputSchema,
  newsletterFlowMutationInputSchema,
  newsletterFlowRunListOutputSchema,
  newsletterFlowSchema,
  newsletterFlowStatsSchema,
  newsletterFlowVersionSchema,
  newsletterOptOutLiftOutputSchema,
  newsletterOutputSchema,
  newsletterPreflightOutputSchema,
  newsletterPreviewOutputSchema,
  newsletterRecipientOutputSchema,
  newsletterRecipientsOutputSchema,
  newsletterSenderIdentitiesOutputSchema,
  newsletterSenderIdentityByIdInputSchema,
  newsletterSenderIdentityOutputSchema,
  newslettersOutputSchema,
  newsletterTestSendOutputSchema,
  organizationAccessOutputSchema,
  organizationAiSettingsOutputSchema,
  organizationOutputSchema,
  prepareNewsletterAssetUploadInputSchema,
  prepareStagedAttachmentUploadInputSchema,
  previewNewsletterInputSchema,
  previewTemplateInputSchema,
  publishAudienceDesignInputSchema,
  publishNewsletterFlowInputSchema,
  publishNewsletterFlowOutputSchema,
  readMailboxInboxAttachmentInputSchema,
  readMailboxInboxMessageRawInputSchema,
  registerNewsletterAssetInputSchema,
  releaseMailboxInboxMessageSecurityInputSchema,
  removeSuppressionInputSchema,
  removeSuppressionOutputSchema,
  removeSuppressionsBatchInputSchema,
  removeSuppressionsBatchOutputSchema,
  renderedTemplateOutputSchema,
  replayWebhookDeliveryInputSchema,
  replyScanOutputSchema,
  replyScanResultsOutputSchema,
  replyToInboxMessageInputSchema,
  replyToInboxThreadInputSchema,
  replyToMessageInputSchema,
  replyToThreadInputSchema,
  resendSubscriberConfirmationInputSchema,
  resetPasswordInputSchema,
  respondToInvitationInputSchema,
  restoreMailboxImportInputSchema,
  restoreTemplateVersionInputSchema,
  resubscribeNewsletterOptOutInputSchema,
  resubscribeSubscriberInputSchema,
  revokeBookingLinkInputSchema,
  revokeMailboxAppPasswordInputSchema,
  revokeSmtpCredentialInputSchema,
  runAutomationInputSchema,
  saveNewsletterFlowDraftInputSchema,
  scheduledMessageOutputSchema,
  scheduledMessagesOutputSchema,
  scheduleNewsletterInputSchema,
  searchDocsInputSchema,
  searchDocsOutputSchema,
  searchDomainsInputSchema,
  segmentOutputSchema,
  segmentsOutputSchema,
  sendInboxReplyDraftInputSchema,
  sendMessageBatchInputSchema,
  sendMessageInputSchema,
  sendNewsletterTestInputSchema,
  sendNewsletterToMoreInputSchema,
  sendResultOutputSchema,
  serviceLevelsOutputSchema,
  smtpCredentialsOutputSchema,
  stagedAttachmentUploadPreparationOutputSchema,
  startNewsletterFlowRunsInputSchema,
  startNewsletterFlowRunsOutputSchema,
  statusOutputSchema,
  stopNewsletterFlowRunInputSchema,
  subscriberActionInputSchema,
  subscriberOutputSchema,
  subscriberResultOutputSchema,
  subscribersBatchOutputSchema,
  subscribersOutputSchema,
  suppressionOutputSchema,
  suppressionsOutputSchema,
  templateByIdInputSchema,
  templateOutputSchema,
  templatesOutputSchema,
  templateVersionInputSchema,
  templateVersionOutputSchema,
  templateVersionsOutputSchema,
  testAutomationInputSchema,
  threadMessagesOutputSchema,
  threadsOutputSchema,
  transactionalDomainByIdInputSchema,
  transactionalDomainOutputSchema,
  transactionalDomainsOutputSchema,
  transactionalSenderOutputSchema,
  transactionalSendersOutputSchema,
  unsubscribeSubscriberInputSchema,
  updateAudienceDesignInputSchema,
  updateAudienceFeedInputSchema,
  updateAudienceInputSchema,
  updateAutomationInputSchema,
  updateBookingLinkInputSchema,
  updateBookingPageInputSchema,
  updateBookingSettingsInputSchema,
  updateCalendarEventInputSchema,
  updateCustomerInputSchema,
  updateDomainInputSchema,
  updateInboxDraftInputSchema,
  updateInboxMessageInputSchema,
  updateInboxReplyDraftInputSchema,
  updateInboxThreadAttentionInputSchema,
  updateMailboxDeliveryRoutingInputSchema,
  updateMailboxFolderInputSchema,
  updateMailboxInputSchema,
  updateMailboxRuleInputSchema,
  updateNewsletterFlowEmailInputSchema,
  updateNewsletterFlowInputSchema,
  updateNewsletterInputSchema,
  updateNewsletterSenderIdentityInputSchema,
  updateOrganizationAiSettingsInputSchema,
  updateOrganizationInputSchema,
  updateScheduledMessageInputSchema,
  updateSegmentInputSchema,
  updateSubscriberInputSchema,
  updateTemplateInputSchema,
  updateTransactionalSenderInputSchema,
  updateWebhookInputSchema,
  updateWelcomeSequenceInputSchema,
  updateWelcomeStepInputSchema,
  uploadDomainLogoInputSchema,
  uploadNewsletterAssetWithFileInputSchema,
  upsertCustomerInputSchema,
  verificationOutputSchema,
  webhookDeliveriesOutputSchema,
  webhookDeliveryDetailOutputSchema,
  webhookOutputSchema,
  webhookSecretOutputSchema,
  webhooksOutputSchema,
  webhookTestOutputSchema,
  webhookWithSecretOutputSchema,
  welcomeSequenceOutputSchema,
  welcomeStepOutputSchema,
} from "./schemas.js";

export type ToolRegistrationResult = {
  readonly knownTools: readonly string[];
  readonly enabledTools: readonly string[];
};

const REPLY_DRAFT_HTML_RULES =
  "Supported HTML: p, br, strong/b, em/i, u, s, a (http, https, mailto, tel), ul, ol, li, blockquote, code, pre, h2, h3, span/mark with the composer's styles, and inline cid: images. h1 becomes h2. Tables and h4-h6 are not supported: their text stays as paragraphs and removed_formatting lists them ('table' for any table part, 'h4', ...), as it lists other dropped elements such as script, style or iframe. Attributes and inline styles outside the composer set are dropped and not reported. Paragraphs are already spaced like the Shipmail composer, so do not add <p><br></p> between them. When html is given without text, the text part is derived from it.";

// All MCP tools are prefixed `shipmail_` so they cannot be shadowed or
// confused with same-named tools registered by peer MCP servers in the same
// host. Earlier drafts used bare names (`send_message`, `delete_domain`) which
// collide trivially across MCP ecosystems.
//
// Per-process session rate limits act as a runaway-agent circuit breaker, NOT
// as an abuse control. The MCP stdio server starts a fresh process per client
// connection so these caps reset on reconnect; an attacker controlling the
// host can bypass them by respawning. Real abuse limiting lives at the API
// (per-API-key tier limits enforced server-side).
const SESSION_LIMITS: Readonly<Record<string, number>> = {
  shipmail_inject_sandbox_inbound: 20,
  shipmail_read_mailbox_inbox_attachment: 10,
  shipmail_release_mailbox_inbox_message_security: 20,
  shipmail_compose_message_with_file: 10,
  shipmail_prepare_staged_attachment_upload: 10,
  shipmail_send_message: 10,
  shipmail_send_message_batch: 5,
  shipmail_update_scheduled_message: 20,
  shipmail_cancel_scheduled_message: 20,
  shipmail_reply_to_message: 10,
  shipmail_respond_to_invitation: 20,
  shipmail_reply_to_thread: 10,
  shipmail_reply_to_inbox_message: 10,
  shipmail_reply_to_inbox_thread: 10,
  shipmail_create_draft: 20,
  shipmail_update_draft: 20,
  shipmail_create_inbox_reply_draft: 20,
  shipmail_update_inbox_reply_draft: 20,
  shipmail_delete_inbox_reply_draft: 20,
  shipmail_send_inbox_reply_draft: 10,
  shipmail_update_inbox_thread_attention: 50,
  shipmail_create_reply_scan: 10,
  shipmail_delete_domain: 3,
  shipmail_delete_mailbox: 5,
  shipmail_suspend_mailbox: 20,
  shipmail_resume_mailbox: 20,
  shipmail_delete_webhook: 5,
  shipmail_delete_event_queue: 5,
  shipmail_rotate_webhook_secret: 5,
  shipmail_test_webhook: 10,
  shipmail_replay_webhook_delivery: 20,
  shipmail_create_domain: 10,
  shipmail_create_mailbox: 20,
  shipmail_create_mailbox_export: 5,
  shipmail_create_mailbox_app_password: 10,
  shipmail_revoke_mailbox_app_password: 20,
  shipmail_create_smtp_credential: 10,
  shipmail_revoke_smtp_credential: 20,
  shipmail_create_transactional_domain: 10,
  shipmail_verify_transactional_domain: 30,
  shipmail_delete_transactional_domain: 10,
  shipmail_create_transactional_sender: 20,
  shipmail_update_transactional_sender: 20,
  shipmail_create_mailbox_import: 5,
  shipmail_cancel_mailbox_import: 10,
  shipmail_resume_mailbox_import: 10,
  shipmail_restore_mailbox_import: 10,
  shipmail_undo_mailbox_import: 10,
  shipmail_create_mailbox_folder: 20,
  shipmail_create_webhook: 10,
  shipmail_create_event_queue: 10,
  shipmail_update_domain: 20,
  shipmail_update_mailbox: 20,
  shipmail_update_mailbox_folder: 20,
  shipmail_update_webhook: 20,
  shipmail_delete_mailbox_folder: 10,
  shipmail_reset_mailbox_password: 10,
  shipmail_create_mailbox_alias: 10,
  shipmail_delete_mailbox_alias: 10,
  shipmail_create_mailbox_forwarding: 10,
  shipmail_delete_mailbox_forwarding: 10,
  shipmail_create_mailbox_rule: 20,
  shipmail_update_mailbox_rule: 20,
  shipmail_delete_mailbox_rule: 10,
  shipmail_set_auto_reply: 20,
  shipmail_update_mailbox_delivery_routing: 20,
  shipmail_update_inbox_message: 50,
  shipmail_move_inbox_message: 50,
  shipmail_delete_inbox_message: 10,
  shipmail_invite_member: 10,
  shipmail_cancel_member_invitation: 20,
  shipmail_approve_member_invitation: 20,
  shipmail_reject_member_invitation: 20,
  shipmail_grant_member_mailbox_access: 20,
  shipmail_revoke_member_mailbox_access: 20,
  shipmail_add_suppression: 50,
  shipmail_remove_suppression: 50,
  shipmail_remove_suppressions_batch: 20,
  shipmail_resubscribe_newsletter_opt_out: 50,
  shipmail_create_customer: 50,
  shipmail_update_customer: 50,
  shipmail_delete_customer: 10,
  shipmail_upsert_customer_by_external_id: 100,
  shipmail_create_template: 20,
  shipmail_update_template: 50,
  shipmail_delete_template: 10,
  shipmail_publish_template: 20,
  shipmail_restore_template_version: 20,
  shipmail_verify_domain: 30,
  shipmail_search_domains: 20,
  shipmail_create_audience: 20,
  shipmail_update_audience: 20,
  shipmail_delete_audience: 5,
  shipmail_update_audience_feed: 20,
  shipmail_rotate_audience_feed: 20,
  shipmail_revoke_audience_feed: 20,
  shipmail_create_audience_segment: 20,
  shipmail_update_audience_segment: 50,
  shipmail_delete_audience_segment: 20,
  shipmail_add_subscriber: 200,
  shipmail_add_subscribers_batch: 20,
  shipmail_update_subscriber: 100,
  shipmail_unsubscribe_subscriber: 100,
  shipmail_resubscribe_subscriber: 100,
  shipmail_resend_subscriber_confirmation: 10,
  shipmail_remove_subscriber: 100,
  shipmail_create_newsletter_from_changelog: 20,
  shipmail_create_newsletter: 20,
  shipmail_update_newsletter: 50,
  shipmail_list_newsletter_assets: 50,
  shipmail_upload_newsletter_asset_with_file: 10,
  shipmail_prepare_newsletter_asset_upload: 10,
  shipmail_register_newsletter_asset: 20,
  shipmail_preview_newsletter: 50,
  shipmail_run_newsletter_preflight: 50,
  shipmail_send_newsletter_test: 20,
  shipmail_schedule_newsletter: 10,
  shipmail_cancel_newsletter: 10,
  shipmail_resume_newsletter: 10,
  shipmail_update_welcome_sequence: 10,
  shipmail_create_welcome_step: 20,
  shipmail_update_welcome_step: 50,
  shipmail_delete_welcome_step: 20,
  shipmail_create_calendar_event: 50,
  shipmail_update_calendar_event: 100,
  shipmail_delete_calendar_event: 50,
  shipmail_create_newsletter_domain: 10,
  shipmail_verify_newsletter_domain: 30,
  shipmail_delete_newsletter_domain: 10,
  shipmail_create_newsletter_sender_identity: 20,
  shipmail_update_newsletter_sender_identity: 20,
  shipmail_delete_newsletter_sender_identity: 10,
  shipmail_create_booking_page: 20,
  shipmail_update_booking_page: 20,
  shipmail_update_booking_settings: 20,
  shipmail_delete_booking_page: 10,
  shipmail_create_booking_link: 20,
  shipmail_update_booking_link: 20,
  shipmail_revoke_booking_link: 20,
  shipmail_create_automation: 20,
  shipmail_update_automation: 20,
  shipmail_run_automation: 20,
};
// Hard ceiling on total tool calls per session, regardless of which tools are
// hit. Catches runaway pagination loops on read tools that don't have explicit
// per-tool caps. Generous so legitimate workflows don't trip it.
const SESSION_TOTAL_LIMIT = 500;
const STATUS_CONTEXT_TIMEOUT_MS = 3_000;

const DEBUG_ENABLED = process.env["SHIPMAIL_MCP_DEBUG"] === "1";

type IdempotentArgs = {
  readonly idempotency_key?: string | undefined;
};

function stripIdempotencyKey<T extends IdempotentArgs>(args: T): Omit<T, "idempotency_key"> {
  const { idempotency_key: _ignored, ...rest } = args;
  return rest;
}

type SendMessageToolArgs = Omit<z.infer<typeof sendMessageInputSchema>, "idempotency_key">;

// The input schema guarantees either a template or a subject; this narrows it to the SDK's union.
function toSendMessageParams(args: SendMessageToolArgs): SendMessageParams {
  const { template, subject, html, text, ...rest } = args;
  if (template !== undefined) return { ...rest, template };
  if (subject === undefined) {
    throw new ValidationError("subject is required unless template is set.");
  }
  return { ...rest, subject, html, text };
}

// A held send went nowhere: lead with a notice so no reader takes the draft for a sent email.
function sendResult(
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
function batchResult(batch: MessageBatch) {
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

function mutationOptions(args?: IdempotentArgs): MethodOptions {
  return {
    idempotencyKey: args?.idempotency_key ?? `mcp_${randomUUID().replace(/-/g, "")}`,
  };
}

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

const MEDIA_TYPE_PATTERN = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,126}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,126}$/i;
const CHARSET_PARAMETER_PATTERN =
  /(?:^|;)\s*charset\s*=\s*(?:"([a-z0-9][a-z0-9._-]{0,39})"|([a-z0-9][a-z0-9._-]{0,39}))(?:\s*;|$)/i;
// Base64 expands bytes by one third. Keep enough headroom for the hosted
// response limit, the JSON-RPC envelope, and attachment metadata.
const MAX_MCP_ATTACHMENT_BYTES = 3 * 1024 * 1024;
// The size a maximum binary attachment already produces as base64, plus envelope
// headroom. Decoded text appears twice in a result (content and structuredContent),
// each JSON-escaped, so it is checked against this after serialization.
const MAX_MCP_ATTACHMENT_RESPONSE_BYTES = Math.ceil((MAX_MCP_ATTACHMENT_BYTES * 4) / 3) + 64 * 1024;

function normalizeAttachmentContentType(contentType: string): string {
  const mediaType = contentType.split(";", 1)[0]?.trim().toLowerCase();
  return mediaType && MEDIA_TYPE_PATTERN.test(mediaType) ? mediaType : "application/octet-stream";
}

function isTextAttachment(contentType: string): boolean {
  return normalizeAttachmentContentType(contentType).startsWith("text/");
}

function decodeTextAttachment(bytes: Uint8Array, contentType: string): string | null {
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

function attachmentResourceUri(mailboxId: string, messageId: string, partId: string): string {
  return `shipmail://mailboxes/${encodeURIComponent(mailboxId)}/inbox/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(partId)}`;
}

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

function withOrganizationParam<T>(inputSchema: T, organizationIds: readonly string[]): T {
  if (organizationIds.length < 2) return inputSchema;
  if (inputSchema === undefined || typeof inputSchema !== "object" || inputSchema === null) {
    return inputSchema;
  }

  // Tools declare inputs either as a whole Zod object or as a bare field map. Zod objects have to
  // be extended rather than spread: spreading one copies its internals and produces a broken
  // schema, which is how this silently added the parameter to nothing at all.
  if ("_def" in inputSchema || "~standard" in inputSchema) {
    const schema = inputSchema as { extend?: (shape: Record<string, unknown>) => unknown };
    if (typeof schema.extend !== "function") return inputSchema;
    return schema.extend({ organization_id: organizationField(organizationIds) }) as T;
  }

  return { ...inputSchema, organization_id: organizationField(organizationIds) } as T;
}

// When a connection holds grants for several organizations, every tool takes an optional
// organization_id so the caller can say which one it means. Injected once here rather than in each
// tool definition. Single-grant connections never see it: there is nothing to disambiguate.
export function registerTools(
  rawServer: McpServer,
  client: ShipmailClient,
  allowedTools?: ReadonlySet<string>,
  grantedOrganizations: readonly GrantedOrganization[] = [],
): ToolRegistrationResult {
  const organizationIds = grantedOrganizations.map((entry) => entry.id);
  const knownTools: string[] = [];
  const enabledTools: string[] = [];
  const callCounts = new Map<string, number>();
  let totalCalls = 0;

  const server = {
    registerTool<
      OutputArgs extends StandardSchemaWithJSON,
      InputArgs extends undefined | StandardSchemaWithJSON = undefined,
    >(
      name: string,
      config: {
        title?: string;
        description?: string;
        inputSchema?: InputArgs;
        outputSchema?: OutputArgs;
        annotations?: ToolAnnotations;
        _meta?: Record<string, unknown>;
      },
      callback: ToolCallback<InputArgs>,
    ): RegisteredTool {
      const capability = getMcpCapability(name);
      if (!capability) {
        throw new Error(`MCP tool ${name} has no capability registry entry.`);
      }

      return rawServer.registerTool(
        name,
        {
          ...config,
          ...(config.description === undefined ? {} : { description: config.description }),
          ...(config.inputSchema === undefined
            ? {}
            : {
                inputSchema: withCachedJsonSchema(
                  withOrganizationParam(config.inputSchema, organizationIds),
                ),
              }),
          // Every tool's published output schema is opened here rather than at each declaration, so
          // a field added to a response can never break a client holding an older schema.
          ...(config.outputSchema === undefined
            ? {}
            : { outputSchema: openOutputSchema(config.outputSchema) }),
          annotations: {
            ...config.annotations,
            ...capability.annotations,
            ...(config.title === undefined ? {} : { title: config.title }),
          },
        },
        callback,
      );
    },
  };

  function registerIfAllowed(name: string, register: () => void): void {
    knownTools.push(name);
    if (allowedTools && !allowedTools.has(name)) return;
    register();
    enabledTools.push(name);
  }

  function checkRateLimit(name: string): void {
    totalCalls += 1;
    if (totalCalls > SESSION_TOTAL_LIMIT) {
      throw new Error(
        `${MCP_RATE_LIMIT_MARKER} Total MCP session call cap reached (max ${SESSION_TOTAL_LIMIT}). Restart the MCP server to reset.`,
      );
    }
    const limit = SESSION_LIMITS[name];
    if (limit === undefined) return;
    const used = callCounts.get(name) ?? 0;
    if (used >= limit) {
      throw new Error(
        `${MCP_RATE_LIMIT_MARKER} Rate limit reached for this MCP session: ${name} (max ${limit} per session). Restart the MCP server to reset.`,
      );
    }
    callCounts.set(name, used + 1);
  }

  async function runTool(
    name: string,
    outputSchema: OutputValidator,
    body: () => Promise<unknown>,
    longField?: LongStringField,
  ): Promise<CallToolResult> {
    const start = performance.now();
    try {
      checkRateLimit(name);
      const raw = await body();
      const parsed = outputSchema.safeParse(raw);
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
      return jsonResult(parsed.data, longField);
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

  async function runToolWithMeta(
    name: string,
    outputSchema: OutputValidator,
    body: () => Promise<{
      readonly structuredContent: unknown;
      readonly meta: Readonly<Record<string, unknown>>;
    }>,
  ): Promise<CallToolResult> {
    const start = performance.now();
    try {
      checkRateLimit(name);
      const raw = await body();
      const parsed = outputSchema.safeParse(raw.structuredContent);
      if (!parsed.success) {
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
      return { ...jsonResult(parsed.data), _meta: { ...raw.meta } };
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

  async function connectionContext(): Promise<{
    organization_access?: Awaited<ReturnType<typeof client.organization.access>>;
    permissions?: {
      scopes: readonly string[];
      constraints: Awaited<ReturnType<typeof client.capabilities.get>>["constraints"];
    };
  }> {
    // On a connection with several organizations this server answers for the first one only, so
    // its plan and scopes would be reported as the whole connection's.
    if (grantedOrganizations.length > 1) return {};
    // A short overall deadline, which also stops the SDK's retries, so a slow or rate-limited
    // context never delays the health answer.
    const options = { signal: AbortSignal.timeout(STATUS_CONTEXT_TIMEOUT_MS) };
    const [access, capabilities] = await Promise.allSettled([
      client.organization.access(options),
      client.capabilities.get(options),
    ]);
    for (const result of [access, capabilities]) {
      if (result.status === "rejected") {
        const reason = result.reason instanceof Error ? result.reason.message : "unknown error";
        process.stderr.write(
          `${JSON.stringify({ tool: "shipmail_status", context_unavailable: reason })}\n`,
        );
      }
    }
    return {
      ...(access.status === "fulfilled" ? { organization_access: access.value } : {}),
      ...(capabilities.status === "fulfilled"
        ? {
            permissions: {
              scopes: capabilities.value.scopes,
              constraints: capabilities.value.constraints,
            },
          }
        : {}),
    };
  }

  registerIfAllowed("shipmail_status", () => {
    server.registerTool(
      "shipmail_status",
      {
        title: "Shipmail API Status",
        description:
          "Return Shipmail API health, the organization this connection acts for with its plan and mailbox access, and the credential's scopes and resource limits. On a connection with several organizations it lists them instead, and takes no organization_id: read one organization's access with the organization access tool and its organization_id. Call it before other work.",
        outputSchema: statusOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async () =>
        runTool("shipmail_status", statusOutputSchema, async () => ({
          status: await client.status.get(),
          ...(await connectionContext()),
          // Reported here rather than from a tool of its own: status is always available on every
          // profile, and it is what a caller checks before starting work. Without it the router's
          // "pass organization_id" error names ids the caller cannot resolve to anything.
          ...(grantedOrganizations.length > 1
            ? {
                organizations: grantedOrganizations.map((entry) => ({
                  id: entry.id,
                  name: entry.name,
                })),
              }
            : {}),
        })),
    );
  });

  registerIfAllowed("shipmail_search_docs", () => {
    server.registerTool(
      "shipmail_search_docs",
      {
        title: "Search Shipmail Docs",
        description:
          "Search the public Shipmail documentation for how-to questions about Shipmail. Cite the returned page URL when you use a result.",
        inputSchema: searchDocsInputSchema,
        outputSchema: searchDocsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ query, limit }) =>
        runTool("shipmail_search_docs", searchDocsOutputSchema, () =>
          client.docs.search({ q: query, limit }),
        ),
    );
  });

  registerIfAllowed("shipmail_get_organization_access", () => {
    server.registerTool(
      "shipmail_get_organization_access",
      {
        title: "Get Organization Access",
        description:
          "Check whether the organization can create mailboxes now: plan, has_access, trial state and end, trial eligibility, mailbox limit and usage, and whether newsletters are allowed. Poll it after the owner opens the billing link: access appears once Shipmail has recorded the payment. Never choose or pay for a plan yourself.",
        // Empty, so a connection with several organizations adds organization_id to it.
        inputSchema: z.object({}),
        outputSchema: organizationAccessOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async () =>
        runTool("shipmail_get_organization_access", organizationAccessOutputSchema, async () => ({
          access: await client.organization.access(),
        })),
    );
  });

  registerIfAllowed("shipmail_get_organization", () => {
    server.registerTool(
      "shipmail_get_organization",
      {
        title: "Get Organization",
        description:
          "Get the organization's name and default_timezone. Calendar availability and timed event creation use that zone when neither the request nor the calendar of the person behind the credential names one; null means Etc/UTC.",
        outputSchema: organizationOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async () =>
        runTool("shipmail_get_organization", organizationOutputSchema, async () => ({
          organization: await client.organization.get(),
        })),
    );
  });

  registerIfAllowed("shipmail_update_organization", () => {
    server.registerTool(
      "shipmail_update_organization",
      {
        title: "Update Organization",
        description:
          "Set the organization's default_timezone (an IANA zone such as Europe/Paris), or null to clear it. Only works when the person behind the credential is an Owner or Admin; otherwise it returns 403.",
        inputSchema: updateOrganizationInputSchema,
        outputSchema: organizationOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_organization", organizationOutputSchema, async () => {
          const { idempotency_key: _key, ...params } = args;
          return {
            organization: await client.organization.update(params, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_get_organization_ai_settings", () => {
    server.registerTool(
      "shipmail_get_organization_ai_settings",
      {
        title: "Get Organization AI Settings",
        description:
          "Get the organization's AI switches: models_enabled (AI features) and automatic_send_enabled (automations may send AI-drafted replies without review), plus effective, which says whether each is in effect now. Shipmail can hold either off for every organization.",
        outputSchema: organizationAiSettingsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async () =>
        runTool(
          "shipmail_get_organization_ai_settings",
          organizationAiSettingsOutputSchema,
          async () => ({ ai_settings: await client.organization.getAiSettings() }),
        ),
    );
  });

  registerIfAllowed("shipmail_update_organization_ai_settings", () => {
    server.registerTool(
      "shipmail_update_organization_ai_settings",
      {
        title: "Update Organization AI Settings",
        description:
          "Turn the organization's AI features (models_enabled) on or off. automatic_send_enabled is read-only and cannot be changed here. Only works when the person behind the credential is an Owner or Admin. Change these only when the user asks.",
        inputSchema: updateOrganizationAiSettingsInputSchema,
        outputSchema: organizationAiSettingsOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool(
          "shipmail_update_organization_ai_settings",
          organizationAiSettingsOutputSchema,
          async () => {
            const { idempotency_key: _key, ...params } = args;
            return {
              ai_settings: await client.organization.updateAiSettings(
                params,
                mutationOptions(args),
              ),
            };
          },
        ),
    );
  });

  registerIfAllowed("shipmail_list_domains", () => {
    server.registerTool(
      "shipmail_list_domains",
      {
        title: "List Domains",
        description: "List domains in the authenticated Shipmail organization.",
        inputSchema: listDomainsInputSchema,
        outputSchema: domainsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_domains", domainsOutputSchema, async () =>
          client.domains.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_domain", () => {
    server.registerTool(
      "shipmail_get_domain",
      {
        title: "Get Domain",
        description: "Fetch one domain, including verification state and registration metadata.",
        inputSchema: getByIdInputSchema,
        outputSchema: domainOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_domain", domainOutputSchema, async () => ({
          domain: await client.domains.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_get_domain_dns_records", () => {
    server.registerTool(
      "shipmail_get_domain_dns_records",
      {
        title: "Get Domain DNS Records",
        description:
          "Return the DNS records Shipmail requires for this domain and live observed values for propagation diagnostics. A connected domain needs four: MX, SPF, DKIM and DMARC. A domain bought through Shipmail also lists two mail-subdomain records, which Shipmail adds itself. This does not update domain state.",
        inputSchema: getByIdInputSchema,
        outputSchema: domainDnsRecordsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async ({ id }) =>
        runTool("shipmail_get_domain_dns_records", domainDnsRecordsOutputSchema, async () => ({
          dns_records: await client.domains.getDnsRecords(id),
        })),
    );
  });

  registerIfAllowed("shipmail_get_domain_health", () => {
    server.registerTool(
      "shipmail_get_domain_health",
      {
        title: "Get Domain Health",
        description:
          "Get a domain's health: whether its MX, SPF, DKIM and DMARC records pass, whether Spamhaus lists the domain, and the last 30 days of delivery from its mailboxes, split by recipient provider (Gmail, Outlook, Yahoo, iCloud, other).",
        inputSchema: getByIdInputSchema,
        outputSchema: domainHealthOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_domain_health", domainHealthOutputSchema, async () => ({
          health: await client.domains.getHealth(id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_domain", () => {
    server.registerTool(
      "shipmail_create_domain",
      {
        title: "Create Domain",
        description:
          "Add an existing domain to Shipmail. This does not purchase a domain; it creates DNS records and verification state.",
        inputSchema: createDomainInputSchema,
        outputSchema: domainOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_create_domain", domainOutputSchema, async () => ({
          domain: await client.domains.create(stripIdempotencyKey(args), mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_update_domain", () => {
    server.registerTool(
      "shipmail_update_domain",
      {
        title: "Update Domain",
        description:
          "Set the public booking name or route unmatched mail for a verified domain to any active mailbox in the same organization, including a mailbox on another domain. Changing the catch-all retargets all unmatched-recipient mail.",
        inputSchema: updateDomainInputSchema,
        outputSchema: domainOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_domain", domainOutputSchema, async () => ({
          domain: await client.domains.update(
            args.id,
            {
              catch_all_mailbox_id: args.catch_all_mailbox_id,
              public_name: args.public_name,
            },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_upload_domain_logo", () => {
    server.registerTool(
      "shipmail_upload_domain_logo",
      {
        title: "Upload Domain Logo",
        description: "Replace a domain's public logo with a PNG or JPEG image up to 1 MiB.",
        inputSchema: uploadDomainLogoInputSchema,
        outputSchema: domainLogoOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, content_type, data_base64 }) =>
        runTool("shipmail_upload_domain_logo", domainLogoOutputSchema, () =>
          client.domains.uploadLogo(id, Buffer.from(data_base64, "base64"), content_type),
        ),
    );
  });

  registerIfAllowed("shipmail_remove_domain_logo", () => {
    server.registerTool(
      "shipmail_remove_domain_logo",
      {
        title: "Remove Domain Logo",
        description: "Remove the public logo from a domain.",
        inputSchema: getByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id }) =>
        runTool("shipmail_remove_domain_logo", acknowledgmentOutputSchema, async () => {
          await client.domains.removeLogo(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  registerIfAllowed("shipmail_delete_domain", () => {
    server.registerTool(
      "shipmail_delete_domain",
      {
        title: "Delete Domain",
        description:
          "Delete a domain from Shipmail. This is destructive and cascades related mailboxes and settings.",
        inputSchema: getByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async ({ id }) =>
        runTool("shipmail_delete_domain", acknowledgmentOutputSchema, async () => {
          await client.domains.delete(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  registerIfAllowed("shipmail_verify_domain", () => {
    server.registerTool(
      "shipmail_verify_domain",
      {
        title: "Verify Domain",
        description:
          "Check current DNS and outbound verification for a domain. This may update Shipmail verification state.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: verificationOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_verify_domain", verificationOutputSchema, async () => ({
          verification: await client.domains.verify(args.id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_search_domains", () => {
    server.registerTool(
      "shipmail_search_domains",
      {
        title: "Search Domains",
        description:
          "Search available domains through Shipmail. This is read-only and does not purchase anything.",
        inputSchema: searchDomainsInputSchema,
        outputSchema: domainSearchOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async (args) =>
        runTool("shipmail_search_domains", domainSearchOutputSchema, async () =>
          client.domains.search(args),
        ),
    );
  });

  registerIfAllowed("shipmail_list_mailboxes", () => {
    server.registerTool(
      "shipmail_list_mailboxes",
      {
        title: "List Mailboxes",
        description: "List mailboxes, optionally filtered by domain.",
        inputSchema: listMailboxesInputSchema,
        outputSchema: mailboxesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_mailboxes", mailboxesOutputSchema, async () =>
          client.mailboxes.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_mailbox", () => {
    server.registerTool(
      "shipmail_get_mailbox",
      {
        title: "Get Mailbox",
        description: "Fetch mailbox metadata and auto-reply settings.",
        inputSchema: getByIdInputSchema,
        outputSchema: mailboxOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_mailbox", mailboxOutputSchema, async () => ({
          mailbox: await client.mailboxes.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_list_mailbox_app_passwords", () => {
    server.registerTool(
      "shipmail_list_mailbox_app_passwords",
      {
        title: "List Mailbox App Passwords",
        description:
          "List app-password metadata for one mailbox. Secret values are never returned by this read operation.",
        inputSchema: getByIdInputSchema,
        outputSchema: mailboxAppPasswordsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool(
          "shipmail_list_mailbox_app_passwords",
          mailboxAppPasswordsOutputSchema,
          async () => ({ app_passwords: await client.mailboxes.listAppPasswords(id) }),
        ),
    );
  });

  registerIfAllowed("shipmail_create_mailbox_app_password", () => {
    server.registerTool(
      "shipmail_create_mailbox_app_password",
      {
        title: "Create Mailbox App Password",
        description:
          "Create a revocable mailbox credential for an email client. The secret appears once in the tool result.",
        inputSchema: createMailboxAppPasswordInputSchema,
        outputSchema: createdMailboxAppPasswordOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool(
          "shipmail_create_mailbox_app_password",
          createdMailboxAppPasswordOutputSchema,
          async () => ({
            app_password: await client.mailboxes.createAppPassword(args.id, {
              name: args.name,
              ...(args.expires_at ? { expires_at: args.expires_at } : {}),
              ...(args.allowed_cidrs ? { allowed_cidrs: args.allowed_cidrs } : {}),
            }),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_revoke_mailbox_app_password", () => {
    server.registerTool(
      "shipmail_revoke_mailbox_app_password",
      {
        title: "Revoke Mailbox App Password",
        description:
          "Permanently revoke one mailbox app password. The associated client will lose access immediately.",
        inputSchema: revokeMailboxAppPasswordInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, app_password_id }) =>
        runTool("shipmail_revoke_mailbox_app_password", acknowledgmentOutputSchema, async () => {
          await client.mailboxes.revokeAppPassword(id, app_password_id);
          return { result: { ok: true, id: app_password_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_smtp_credentials", () => {
    server.registerTool(
      "shipmail_list_smtp_credentials",
      {
        title: "List SMTP Credentials",
        description:
          "List the active SMTP credentials of the organization's transactional senders, newest first, or of one sender with from. Passwords are never returned.",
        inputSchema: listSmtpCredentialsInputSchema,
        outputSchema: smtpCredentialsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ from }) =>
        runTool("shipmail_list_smtp_credentials", smtpCredentialsOutputSchema, async () => ({
          smtp_credentials: await client.smtpCredentials.list(from ? { from } : undefined),
        })),
    );
  });

  registerIfAllowed("shipmail_create_smtp_credential", () => {
    server.registerTool(
      "shipmail_create_smtp_credential",
      {
        title: "Create SMTP Credential",
        description:
          "Create an SMTP credential that sends as one transactional sender's address, for an SMTP client such as Supabase Auth. Its messages count as transactional email from that sender, like an API send. A sender has at most 5. The password appears once in the tool result.",
        inputSchema: createSmtpCredentialInputSchema,
        outputSchema: createdSmtpCredentialOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      async ({ from, name }) =>
        runTool("shipmail_create_smtp_credential", createdSmtpCredentialOutputSchema, async () => ({
          smtp_credential: await client.smtpCredentials.create({ from, name }),
        })),
    );
  });

  registerIfAllowed("shipmail_revoke_smtp_credential", () => {
    server.registerTool(
      "shipmail_revoke_smtp_credential",
      {
        title: "Revoke SMTP Credential",
        description:
          "Permanently revoke one SMTP credential. SMTP clients that use it can no longer send.",
        inputSchema: revokeSmtpCredentialInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id }) =>
        runTool("shipmail_revoke_smtp_credential", acknowledgmentOutputSchema, async () => {
          await client.smtpCredentials.revoke(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_transactional_domains", () => {
    server.registerTool(
      "shipmail_list_transactional_domains",
      {
        title: "List Transactional Domains",
        description:
          "List the organization's transactional sending subdomains with their status and the DNS records to publish.",
        inputSchema: listTransactionalDomainsInputSchema,
        outputSchema: transactionalDomainsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async () =>
        runTool(
          "shipmail_list_transactional_domains",
          transactionalDomainsOutputSchema,
          async () => ({
            transactional_domains: await client.transactionalDomains.list(),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_create_transactional_domain", () => {
    server.registerTool(
      "shipmail_create_transactional_domain",
      {
        title: "Create Transactional Domain",
        description:
          "Step 1 of transactional email setup: create a sending subdomain (such as mail.example.com) of a verified domain of the organization. Returns dns_records to publish at the DNS host; then verify the domain, create a transactional sender on it, and send with a message send or an SMTP credential. Calling it again with the same values resumes a setup that stopped part way.",
        inputSchema: createTransactionalDomainInputSchema,
        outputSchema: transactionalDomainOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool(
          "shipmail_create_transactional_domain",
          transactionalDomainOutputSchema,
          async () => ({
            transactional_domain: await client.transactionalDomains.create(
              stripIdempotencyKey(args),
              mutationOptions(args),
            ),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_get_transactional_domain", () => {
    server.registerTool(
      "shipmail_get_transactional_domain",
      {
        title: "Get Transactional Domain",
        description:
          "Get one transactional sending subdomain with its status and the DNS records to publish.",
        inputSchema: getTransactionalDomainInputSchema,
        outputSchema: transactionalDomainOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_transactional_domain", transactionalDomainOutputSchema, async () => ({
          transactional_domain: await client.transactionalDomains.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_verify_transactional_domain", () => {
    server.registerTool(
      "shipmail_verify_transactional_domain",
      {
        title: "Verify Transactional Domain",
        description:
          "Step 2 of transactional email setup, after the dns_records are published: check them now and return the domain with the status of each. DNS can take minutes to propagate; call again later while the status is not verified. Once verified, create a transactional sender on it.",
        inputSchema: transactionalDomainByIdInputSchema,
        outputSchema: transactionalDomainOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool(
          "shipmail_verify_transactional_domain",
          transactionalDomainOutputSchema,
          async () => ({
            transactional_domain: await client.transactionalDomains.verify(
              args.id,
              mutationOptions(args),
            ),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_delete_transactional_domain", () => {
    server.registerTool(
      "shipmail_delete_transactional_domain",
      {
        title: "Delete Transactional Domain",
        description:
          "Delete a transactional sending subdomain. Refused while any sender uses it, even one turned off. Contact support to remove it.",
        inputSchema: transactionalDomainByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id }) =>
        runTool("shipmail_delete_transactional_domain", acknowledgmentOutputSchema, async () => {
          await client.transactionalDomains.delete(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_transactional_senders", () => {
    server.registerTool(
      "shipmail_list_transactional_senders",
      {
        title: "List Transactional Senders",
        description:
          "List the organization's transactional senders whose reply mailbox this key can reach, or only those on one domain with domain_id.",
        inputSchema: listTransactionalSendersInputSchema,
        outputSchema: transactionalSendersOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ domain_id }) =>
        runTool(
          "shipmail_list_transactional_senders",
          transactionalSendersOutputSchema,
          async () => ({
            transactional_senders: await client.transactionalSenders.list(
              domain_id ? { domain_id } : undefined,
            ),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_create_transactional_sender", () => {
    server.registerTool(
      "shipmail_create_transactional_sender",
      {
        title: "Create Transactional Sender",
        description:
          "Step 3 of transactional email setup, once the transactional domain is verified: create a sender address such as hello@mail.example.com. Replies go to the chosen mailbox. Then send from the address with a message send (the first one to your own address is the test send) or create an SMTP credential for it.",
        inputSchema: createTransactionalSenderInputSchema,
        outputSchema: transactionalSenderOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool(
          "shipmail_create_transactional_sender",
          transactionalSenderOutputSchema,
          async () => ({
            transactional_sender: await client.transactionalSenders.create(
              stripIdempotencyKey(args),
              mutationOptions(args),
            ),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_get_transactional_sender", () => {
    server.registerTool(
      "shipmail_get_transactional_sender",
      {
        title: "Get Transactional Sender",
        description: "Get one transactional sender with its address, reply mailbox, and state.",
        inputSchema: getTransactionalSenderInputSchema,
        outputSchema: transactionalSenderOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_transactional_sender", transactionalSenderOutputSchema, async () => ({
          transactional_sender: await client.transactionalSenders.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_update_transactional_sender", () => {
    server.registerTool(
      "shipmail_update_transactional_sender",
      {
        title: "Update Transactional Sender",
        description:
          "Change a transactional sender: state disabled turns it off and active turns it back on, mailbox_id moves it to another reply mailbox, refuse_disposable refuses throwaway recipient domains. A move applies first. There is no delete; turn a sender off instead.",
        inputSchema: updateTransactionalSenderInputSchema,
        outputSchema: transactionalSenderOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool(
          "shipmail_update_transactional_sender",
          transactionalSenderOutputSchema,
          async () => {
            const { id, idempotency_key: _key, ...params } = args;
            return {
              transactional_sender: await client.transactionalSenders.update(
                id,
                params,
                mutationOptions(args),
              ),
            };
          },
        ),
    );
  });

  registerIfAllowed("shipmail_suspend_mailbox", () => {
    server.registerTool(
      "shipmail_suspend_mailbox",
      {
        title: "Suspend Mailbox",
        description:
          "Manually suspend a mailbox. Authentication, sending, receiving, and Assistant automation execution are blocked until the manual suspension is removed.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: mailboxOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_suspend_mailbox", mailboxOutputSchema, async () => ({
          mailbox: await client.mailboxes.suspend(args.id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_resume_mailbox", () => {
    server.registerTool(
      "shipmail_resume_mailbox",
      {
        title: "Resume Mailbox",
        description:
          "Remove a mailbox's manual suspension. Billing, security, reputation, or AWS restrictions remain active independently.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: mailboxOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_resume_mailbox", mailboxOutputSchema, async () => ({
          mailbox: await client.mailboxes.resume(args.id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_create_mailbox", () => {
    server.registerTool(
      "shipmail_create_mailbox",
      {
        title: "Create Mailbox",
        description:
          "Create a mailbox on an existing domain. With generate_password, nobody learns the password: tell the user to set one in Shipmail > Mailboxes before they connect a mail app. With password, first ask the user where they will save it, then give it to them once the mailbox exists; Shipmail never shows it again.",
        inputSchema: createMailboxInputSchema,
        outputSchema: mailboxOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_mailbox", mailboxOutputSchema, async () => {
          const base = {
            domain_id: args.domain_id,
            address: args.address,
            ...(args.display_name === undefined ? {} : { display_name: args.display_name }),
          };
          let params: CreateMailboxParams;
          if (args.generate_password === true) {
            params = { ...base, generate_password: true };
          } else if (args.password !== undefined) {
            params = { ...base, password: args.password };
          } else {
            throw new Error("Mailbox password validation failed.");
          }

          return {
            mailbox: await client.mailboxes.create(params, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_create_mailbox_export", () => {
    server.registerTool(
      "shipmail_create_mailbox_export",
      {
        title: "Export Mailbox",
        description:
          "Create a private ZIP snapshot of one mailbox. The export runs in the background and returns a short-lived download URL when complete.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: mailboxExportOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_create_mailbox_export", mailboxExportOutputSchema, async () => ({
          export: await client.mailboxes.createExport(args.id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_get_mailbox_export", () => {
    server.registerTool(
      "shipmail_get_mailbox_export",
      {
        title: "Get Mailbox Export",
        description:
          "Read one mailbox export job. A completed response includes a private download URL that expires in at most five minutes.",
        inputSchema: mailboxExportScopedInputSchema,
        outputSchema: mailboxExportOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async ({ id, export_id }) =>
        runTool("shipmail_get_mailbox_export", mailboxExportOutputSchema, async () => ({
          export: await client.mailboxes.getExport(id, export_id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_mailbox_import", () => {
    server.registerTool(
      "shipmail_create_mailbox_import",
      {
        title: "Import a Mailbox",
        description:
          "Start an IMAP import from another provider into a Shipmail mailbox. The source accepts an app, device, or IMAP password. Outlook imports require the dashboard's Microsoft sign-in. Imports run in the background.",
        inputSchema: createMailboxImportInputSchema,
        outputSchema: importOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      async ({ id, provider, email, password, host, port, range, include_spam, include_trash }) =>
        runTool("shipmail_create_mailbox_import", importOutputSchema, async () => ({
          import: await client.mailboxes.createImport(id, {
            source: {
              type: "imap",
              provider,
              email,
              password,
              ...(host !== undefined ? { host } : {}),
              ...(port !== undefined ? { port } : {}),
            },
            options: {
              ...(range !== undefined ? { range } : {}),
              ...(include_spam !== undefined ? { include_spam } : {}),
              ...(include_trash !== undefined ? { include_trash } : {}),
            },
          }),
        })),
    );
  });

  registerIfAllowed("shipmail_list_mailbox_imports", () => {
    server.registerTool(
      "shipmail_list_mailbox_imports",
      {
        title: "List Mailbox Imports",
        description: "List recent imports for a mailbox with their status and counters.",
        inputSchema: getByIdInputSchema,
        outputSchema: importsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_list_mailbox_imports", importsOutputSchema, async () => ({
          imports: await client.mailboxes.listImports(id),
        })),
    );
  });

  registerIfAllowed("shipmail_get_mailbox_import", () => {
    server.registerTool(
      "shipmail_get_mailbox_import",
      {
        title: "Get Mailbox Import",
        description: "Fetch one import with live progress counters and the per-folder report.",
        inputSchema: importScopedInputSchema,
        outputSchema: importOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, import_id }) =>
        runTool("shipmail_get_mailbox_import", importOutputSchema, async () => ({
          import: await client.mailboxes.getImport(id, import_id),
        })),
    );
  });

  registerIfAllowed("shipmail_cancel_mailbox_import", () => {
    server.registerTool(
      "shipmail_cancel_mailbox_import",
      {
        title: "Cancel Mailbox Import",
        description:
          "Stop a running import. Mail already imported stays in the mailbox. Uploaded source files and the durable cursor are retained.",
        inputSchema: importScopedInputSchema,
        outputSchema: importOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, import_id }) =>
        runTool("shipmail_cancel_mailbox_import", importOutputSchema, async () => ({
          import: await client.mailboxes.cancelImport(id, import_id),
        })),
    );
  });

  registerIfAllowed("shipmail_resume_mailbox_import", () => {
    server.registerTool(
      "shipmail_resume_mailbox_import",
      {
        title: "Resume Mailbox Import",
        description:
          "Resume a stopped uploaded-file import from its durable cursor without uploading the source again.",
        inputSchema: importScopedInputSchema,
        outputSchema: importOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, import_id }) =>
        runTool("shipmail_resume_mailbox_import", importOutputSchema, async () => ({
          import: await client.mailboxes.resumeImport(id, import_id),
        })),
    );
  });

  registerIfAllowed("shipmail_restore_mailbox_import", () => {
    server.registerTool(
      "shipmail_restore_mailbox_import",
      {
        title: "Restore Mailbox Import Source",
        description:
          "Rebind matching staged replacement files to a cancelled or failed uploaded import. The same import job resumes from its durable cursor.",
        inputSchema: restoreMailboxImportInputSchema,
        outputSchema: importOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, import_id, file_ids }) =>
        runTool("shipmail_restore_mailbox_import", importOutputSchema, async () => ({
          import: await client.mailboxes.restoreImport(id, import_id, { file_ids }),
        })),
    );
  });

  registerIfAllowed("shipmail_undo_mailbox_import", () => {
    server.registerTool(
      "shipmail_undo_mailbox_import",
      {
        title: "Undo Mailbox Import",
        description:
          "Queue deletion of messages created by an import. Mail that already existed in the mailbox is not touched.",
        inputSchema: importScopedInputSchema,
        outputSchema: importOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, import_id }) =>
        runTool("shipmail_undo_mailbox_import", importOutputSchema, async () => ({
          import: await client.mailboxes.undoImport(id, import_id),
        })),
    );
  });

  registerIfAllowed("shipmail_update_mailbox", () => {
    server.registerTool(
      "shipmail_update_mailbox",
      {
        title: "Update Mailbox",
        description: "Update a mailbox display name or API-agent security hold setting.",
        inputSchema: updateMailboxInputSchema,
        outputSchema: mailboxOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_mailbox", mailboxOutputSchema, async () => ({
          mailbox: await client.mailboxes.update(
            args.id,
            {
              ...(args.display_name !== undefined ? { display_name: args.display_name } : {}),
              ...(args.agent_security_hold !== undefined
                ? { agent_security_hold: args.agent_security_hold }
                : {}),
            },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_delete_mailbox", () => {
    server.registerTool(
      "shipmail_delete_mailbox",
      {
        title: "Delete Mailbox",
        description: "Delete a mailbox. This is destructive.",
        inputSchema: getByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async ({ id }) =>
        runTool("shipmail_delete_mailbox", acknowledgmentOutputSchema, async () => {
          await client.mailboxes.delete(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_mailbox_folders", () => {
    server.registerTool(
      "shipmail_list_mailbox_folders",
      {
        title: "List Mailbox Folders",
        description:
          "List system and custom folders for a mailbox, including unread counts and folder IDs for inbox rules and Assistant automations.",
        inputSchema: getByIdInputSchema,
        outputSchema: mailboxFoldersOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_list_mailbox_folders", mailboxFoldersOutputSchema, async () => ({
          folders: await client.mailboxes.listFolders(id),
        })),
    );
  });

  registerIfAllowed("shipmail_list_mailbox_rules", () => {
    server.registerTool(
      "shipmail_list_mailbox_rules",
      {
        title: "List Mailbox Rules",
        description:
          "List deterministic server-side inbox rules and destination folders for a mailbox.",
        inputSchema: getByIdInputSchema,
        outputSchema: mailboxRulesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_list_mailbox_rules", mailboxRulesOutputSchema, async () => ({
          rules: await loadMailboxRules(client, id),
        })),
    );
  });

  registerIfAllowed("shipmail_get_mailbox_rule", () => {
    server.registerTool(
      "shipmail_get_mailbox_rule",
      {
        title: "Get Mailbox Rule",
        description: "Fetch one deterministic inbox rule by exact rule ID for a mailbox.",
        inputSchema: getMailboxRuleInputSchema,
        outputSchema: mailboxRuleOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, rule_id }) =>
        runTool("shipmail_get_mailbox_rule", mailboxRuleOutputSchema, async () => {
          const current = await loadMailboxRules(client, id);
          return { rule: toMcpMailboxRule(id, findRuleOrThrow(current.rules, rule_id)) };
        }),
    );
  });

  registerIfAllowed("shipmail_create_mailbox_rule", () => {
    server.registerTool(
      "shipmail_create_mailbox_rule",
      {
        title: "Create Mailbox Rule",
        description:
          "Create one deterministic server-side inbox rule. Rules change future inbound mail handling. Custom folder targets belong to the mailbox.",
        inputSchema: createMailboxRuleInputSchema,
        outputSchema: mailboxRuleOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_mailbox_rule", mailboxRuleOutputSchema, async () => {
          const current = await loadMailboxRules(client, args.id);
          assertCustomFoldersBelongToMailbox(current.folders, args.actions);
          const nextRule = {
            id: randomUUID(),
            name: args.name,
            enabled: args.enabled,
            match_mode: args.match_mode,
            stop: args.stop,
            conditions: args.conditions,
            actions: args.actions,
          };
          const merged = withPositions(
            insertRuleAt(
              withoutPositions(current.rules),
              nextRule,
              args.position ?? current.rules.length,
            ),
          );
          const updated = await saveMailboxRules(client, args.id, merged, mutationOptions(args));
          const created = updated.rules.find((rule) => rule.id === nextRule.id);
          if (!created) {
            throw new Error("Created mailbox rule was not returned by the API.");
          }
          return { rule: toMcpMailboxRule(args.id, created) };
        }),
    );
  });

  registerIfAllowed("shipmail_update_mailbox_rule", () => {
    server.registerTool(
      "shipmail_update_mailbox_rule",
      {
        title: "Update Mailbox Rule",
        description:
          "Update one deterministic inbox rule by exact rule ID. Custom folder targets belong to the mailbox. expected_position detects concurrent reordering.",
        inputSchema: updateMailboxRuleInputSchema,
        outputSchema: mailboxRuleOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_mailbox_rule", mailboxRuleOutputSchema, async () => {
          const current = await loadMailboxRules(client, args.id);
          const existing = findRuleOrThrow(current.rules, args.rule_id);
          assertExpectedPosition(existing, args.expected_position);
          const patched = {
            id: existing.id,
            name: args.name ?? existing.name,
            enabled: args.enabled ?? existing.enabled,
            match_mode: args.match_mode ?? existing.match_mode,
            stop: args.stop ?? existing.stop,
            conditions: args.conditions ?? existing.conditions,
            actions: args.actions ?? existing.actions,
          };
          assertCustomFoldersBelongToMailbox(current.folders, patched.actions);
          const remaining = withoutPositions(
            current.rules.filter((rule) => rule.id !== args.rule_id),
          );
          const merged = withPositions(
            replaceRuleAt(remaining, patched, args.position ?? existing.position),
          );
          const updated = await saveMailboxRules(client, args.id, merged, mutationOptions(args));
          const saved = updated.rules.find((rule) => rule.id === args.rule_id);
          if (!saved) {
            throw new Error("Updated mailbox rule was not returned by the API.");
          }
          return { rule: toMcpMailboxRule(args.id, saved) };
        }),
    );
  });

  registerIfAllowed("shipmail_delete_mailbox_rule", () => {
    server.registerTool(
      "shipmail_delete_mailbox_rule",
      {
        title: "Delete Mailbox Rule",
        description:
          "Delete one deterministic inbox rule by exact rule ID. Bulk deletion is unavailable. expected_position detects concurrent reordering.",
        inputSchema: deleteMailboxRuleInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, rule_id, expected_position }) =>
        runTool("shipmail_delete_mailbox_rule", acknowledgmentOutputSchema, async () => {
          const current = await loadMailboxRules(client, id);
          const existing = findRuleOrThrow(current.rules, rule_id);
          assertExpectedPosition(existing, expected_position);
          const merged = withPositions(
            withoutPositions(current.rules.filter((rule) => rule.id !== rule_id)),
          );
          await saveMailboxRules(client, id, merged, mutationOptions());
          return { result: { ok: true, id: rule_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_create_mailbox_folder", () => {
    server.registerTool(
      "shipmail_create_mailbox_folder",
      {
        title: "Create Mailbox Folder",
        description: "Create a custom folder or subfolder for a mailbox.",
        inputSchema: createMailboxFolderInputSchema,
        outputSchema: mailboxFolderOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_mailbox_folder", mailboxFolderOutputSchema, async () => ({
          folder: await client.mailboxes.createFolder(
            args.id,
            { name: args.name, parent_id: args.parent_id },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_update_mailbox_folder", () => {
    server.registerTool(
      "shipmail_update_mailbox_folder",
      {
        title: "Update Mailbox Folder",
        description:
          "Rename a custom mailbox folder. System folders cannot be renamed. Inbox rules and Assistant automations keep the stable folder ID.",
        inputSchema: updateMailboxFolderInputSchema,
        outputSchema: mailboxFolderOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_mailbox_folder", mailboxFolderOutputSchema, async () => ({
          folder: await client.mailboxes.updateFolder(
            args.id,
            args.folder_id,
            { name: args.name },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_delete_mailbox_folder", () => {
    server.registerTool(
      "shipmail_delete_mailbox_folder",
      {
        title: "Delete Mailbox Folder",
        description:
          "Delete a custom mailbox folder. A message also filed in a folder outside this folder and its subfolders only loses them; the remaining messages move to Trash. Returns a conflict while an inbox rule or automation references it.",
        inputSchema: deleteMailboxFolderInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, folder_id }) =>
        runTool("shipmail_delete_mailbox_folder", acknowledgmentOutputSchema, async () => {
          await client.mailboxes.deleteFolder(id, folder_id);
          return { result: { ok: true, id: folder_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_mailbox_identities", () => {
    server.registerTool(
      "shipmail_list_mailbox_identities",
      {
        title: "List Mailbox Identities",
        description: "List JMAP sending identities for a mailbox.",
        inputSchema: getByIdInputSchema,
        outputSchema: mailboxIdentitiesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_list_mailbox_identities", mailboxIdentitiesOutputSchema, async () => ({
          identities: await client.mailboxes.listIdentities(id),
        })),
    );
  });

  registerIfAllowed("shipmail_list_mailbox_inbox_messages", () => {
    server.registerTool(
      "shipmail_list_mailbox_inbox_messages",
      {
        title: "List Mailbox Inbox Messages",
        description:
          "List inbound/JMAP message summaries with headers, preview, folders, keywords, and cursor, date, folder, keyword, unread, search, from, to, subject, and attachment filters. Without a folder filter it lists every folder, Junk included. With one, junk_total counts matching messages held in Junk: check it before concluding that a message has not arrived. During a rebuild, search_text, from, to, or subject filters can return search_index_incomplete and omit matches.",
        inputSchema: listMailboxInboxMessagesInputSchema,
        outputSchema: inboxMessageSummariesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async (args) =>
        runTool(
          "shipmail_list_mailbox_inbox_messages",
          inboxMessageSummariesOutputSchema,
          async () => {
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
        ),
    );
  });

  registerIfAllowed("shipmail_get_mailbox_inbox_thread", () => {
    server.registerTool(
      "shipmail_get_mailbox_inbox_thread",
      {
        title: "Get Mailbox Inbox Thread",
        description:
          "Fetch full inbound thread messages for a mailbox, including body parts and attachment metadata. thread_id accepts a conversation ID or mail-server thread ID; responses include the stable conversation_id and version, the conversation version a reply draft takes as expected_version.",
        inputSchema: getMailboxInboxThreadInputSchema,
        outputSchema: inboxThreadOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async ({ id, thread_id }) =>
        runTool("shipmail_get_mailbox_inbox_thread", inboxThreadOutputSchema, async () => ({
          inbox_thread: await client.mailboxes.getInboxThread(id, thread_id),
        })),
    );
  });

  registerIfAllowed("shipmail_get_mailbox_inbox_message", () => {
    server.registerTool(
      "shipmail_get_mailbox_inbox_message",
      {
        title: "Get Mailbox Inbox Message",
        description: "Fetch one exact JMAP inbox message.",
        inputSchema: getMailboxInboxMessageInputSchema,
        outputSchema: inboxMessageOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async ({ id, message_id }) =>
        runTool("shipmail_get_mailbox_inbox_message", inboxMessageOutputSchema, async () => ({
          inbox_message: await client.mailboxes.getInboxMessage(id, message_id),
        })),
    );
  });

  registerIfAllowed("shipmail_release_mailbox_inbox_message_security", () => {
    server.registerTool(
      "shipmail_release_mailbox_inbox_message_security",
      {
        title: "Release Held Inbox Message",
        description:
          "Release the exact inbox message snapshot inspected by a security reviewer. Fetch the message first and pass its security.content_sha256. A changed snapshot returns a conflict.",
        inputSchema: releaseMailboxInboxMessageSecurityInputSchema,
        outputSchema: inboxMessageSecurityReviewOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async ({ id, message_id, decision, reason, expected_content_sha256 }) =>
        runTool(
          "shipmail_release_mailbox_inbox_message_security",
          inboxMessageSecurityReviewOutputSchema,
          async () => ({
            security_review: await client.mailboxes.releaseInboxMessageSecurity(id, message_id, {
              decision,
              reason,
              expected_content_sha256,
            }),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_read_mailbox_inbox_attachment", () => {
    server.registerTool(
      "shipmail_read_mailbox_inbox_attachment",
      {
        title: "Read Mailbox Inbox Attachment",
        description:
          "Fetch one attachment from an exact JMAP inbox message. Decodable text attachments are returned in attachment.text; other attachments are embedded resources. The input uses the attachment part ID.",
        inputSchema: readMailboxInboxAttachmentInputSchema,
        outputSchema: inboxAttachmentContentOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async ({ id, message_id, part_id }) => {
        let resource: EmbeddedResource | undefined;
        let text: string | undefined;
        const result = await runTool(
          "shipmail_read_mailbox_inbox_attachment",
          inboxAttachmentContentOutputSchema,
          async () => {
            const message = inboxFullMessageSchema.parse(
              await client.mailboxes.getInboxMessage(id, message_id),
            );
            const attachment = message.attachments.find(
              (candidate) => candidate.part_id === part_id,
            );
            if (!attachment) {
              throw new NotFoundError(`Attachment part ${part_id} was not found on this message.`);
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
            text = decodeTextAttachment(bytes, attachment.content_type) ?? undefined;
            if (text === undefined) {
              resource = {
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
            }

            return {
              attachment: {
                object: "inbox_attachment_content",
                mailbox_id: id,
                message_id: message.id,
                part_id: attachment.part_id,
                blob_id: attachment.blob_id,
                name: attachment.name,
                content_type: attachment.content_type,
                size: bytes.byteLength,
                ...(text !== undefined ? { text } : {}),
              },
            };
          },
          { path: ["attachment", "text"], maxLength: MAX_MCP_ATTACHMENT_BYTES },
        );
        if (result.isError) return result;
        if (resource !== undefined) return { ...result, content: [...result.content, resource] };
        // Quotes, backslashes and control characters expand when escaped. Reject rather than
        // silently truncate a result that exceeds the budget once serialized.
        if (
          text !== undefined &&
          Buffer.byteLength(JSON.stringify(result), "utf8") > MAX_MCP_ATTACHMENT_RESPONSE_BYTES
        ) {
          return errorResult(
            new ValidationError(
              "Text attachment exceeds the MCP response budget after JSON encoding.",
            ),
          );
        }
        return result;
      },
    );
  });

  registerIfAllowed("shipmail_read_mailbox_inbox_message_raw", () => {
    server.registerTool(
      "shipmail_read_mailbox_inbox_message_raw",
      {
        title: "Read Raw Inbox Message",
        description:
          "Fetch the stored MIME source of one inbox or sent message: every header, then the encoded body. Use it to inspect headers or a bounce in full. Messages over 3 MB are refused here.",
        inputSchema: readMailboxInboxMessageRawInputSchema,
        outputSchema: inboxMessageRawOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async ({ id, message_id }) => {
        const result = await runTool(
          "shipmail_read_mailbox_inbox_message_raw",
          inboxMessageRawOutputSchema,
          async () => {
            const bytes = await client.mailboxes.downloadInboxMessageRaw(id, message_id);
            if (bytes.byteLength > MAX_MCP_ATTACHMENT_BYTES) {
              throw new ValidationError("Message exceeds the MCP read limit of 3 MB.");
            }
            return {
              raw_message: {
                object: "inbox_message_raw",
                mailbox_id: id,
                message_id,
                size: bytes.byteLength,
                text: new TextDecoder().decode(bytes),
              },
            };
          },
          { path: ["raw_message", "text"], maxLength: MAX_MCP_ATTACHMENT_BYTES },
        );
        if (result.isError) return result;
        if (Buffer.byteLength(JSON.stringify(result), "utf8") > MAX_MCP_ATTACHMENT_RESPONSE_BYTES) {
          return errorResult(
            new ValidationError("Message exceeds the MCP response budget after JSON encoding."),
          );
        }
        return result;
      },
    );
  });

  registerIfAllowed("shipmail_list_mailbox_inbox_threads", () => {
    server.registerTool(
      "shipmail_list_mailbox_inbox_threads",
      {
        title: "List Inbox Attention Queue",
        description:
          "List deterministic inbox thread attention states with keyset cursors. Defaults to needs_reply and oldest first. unread=true keeps threads with unread Inbox mail. The attention queue uses database results during a search index rebuild.",
        inputSchema: listMailboxInboxThreadsInputSchema,
        outputSchema: inboxThreadsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, ...params }) =>
        runTool("shipmail_list_mailbox_inbox_threads", inboxThreadsOutputSchema, async () => ({
          inbox_threads: await client.mailboxes.listInboxThreads(id, params),
        })),
    );
  });

  registerIfAllowed("shipmail_update_inbox_thread_attention", () => {
    server.registerTool(
      "shipmail_update_inbox_thread_attention",
      {
        title: "Update Inbox Thread Attention",
        description:
          "Complete, reopen, or schedule follow-up for one inbox thread using its current version, or assign it to a teammate. `assigned_member_id` takes a member ID, or null to unassign; send it alone, without a version. `thread_id` accepts a conversation ID (thd_...) or a thread ID.",
        inputSchema: updateInboxThreadAttentionInputSchema,
        outputSchema: inboxThreadAttentionOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool(
          "shipmail_update_inbox_thread_attention",
          inboxThreadAttentionOutputSchema,
          async () => {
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
        ),
    );
  });

  registerIfAllowed("shipmail_create_draft", () => {
    server.registerTool(
      "shipmail_create_draft",
      {
        title: "Save New Email Draft",
        description: `Save a new email, rather than a reply, in the mailbox's Drafts folder. It sends nothing, and this MCP has no send operation for it. ${REPLY_DRAFT_HTML_RULES}`,
        inputSchema: createInboxDraftInputSchema,
        outputSchema: inboxDraftOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_draft", inboxDraftOutputSchema, async () => {
          const { id, ...params } = stripIdempotencyKey(args);
          return {
            inbox_draft: await client.mailboxes.createInboxDraft(id, params, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_get_draft", () => {
    server.registerTool(
      "shipmail_get_draft",
      {
        title: "Get New Email Draft",
        description:
          "Read a saved new-message draft with its recipients, subject, html, text and files. Each file's id keeps that file in an update. Not found once a person sent or deleted the draft in their own client.",
        inputSchema: getInboxDraftInputSchema,
        outputSchema: inboxDraftOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, draft_id }) =>
        runTool("shipmail_get_draft", inboxDraftOutputSchema, async () => ({
          inbox_draft: await client.mailboxes.getInboxDraft(id, draft_id),
        })),
    );
  });

  registerIfAllowed("shipmail_delete_draft", () => {
    server.registerTool(
      "shipmail_delete_draft",
      {
        title: "Delete New Email Draft",
        description:
          "Delete a saved new-message draft from the Drafts folder. Returns a conflict while a send holds it, it waits in a scheduled send, or a person took it over in the inbox composer.",
        inputSchema: deleteInboxDraftInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_delete_draft", acknowledgmentOutputSchema, async () => {
          await client.mailboxes.deleteInboxDraft(args.id, args.draft_id, mutationOptions(args));
          return { result: { ok: true, id: args.draft_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_update_draft", () => {
    server.registerTool(
      "shipmail_update_draft",
      {
        title: "Correct New Email Draft",
        description: `Correct a saved new-message draft. Name only the fields that change: text or html replaces the whole body, and files stay unless attachments is given (read the draft first for current file ids). The draft id and review_url stay the same, and message_id changes. It sends nothing. ${REPLY_DRAFT_HTML_RULES}`,
        inputSchema: updateInboxDraftInputSchema,
        outputSchema: inboxDraftOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_draft", inboxDraftOutputSchema, async () => {
          const { id, draft_id: draftId, ...params } = stripIdempotencyKey(args);
          return {
            inbox_draft: await client.mailboxes.updateInboxDraft(
              id,
              draftId,
              params,
              mutationOptions(args),
            ),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_create_inbox_reply_draft", () => {
    server.registerTool(
      "shipmail_create_inbox_reply_draft",
      {
        title: "Create Safe Inbox Reply Draft",
        description: `Reply in an existing conversation: this, not saving a new draft, keeps the reply in the thread. Create a server-recipient-derived reply draft against a thread version. This does not send email. Set quote_history: true to include the earlier message below your text when it is sent. When nobody has replied yet it makes a follow-up to the conversation's last sent message, to that message's To and Cc (reply_all keeps the Cc); a follow-up to a message that bounced or failed is refused. expected_version is the version field of the inbox thread read or the inbox thread queue. ${REPLY_DRAFT_HTML_RULES}`,
        inputSchema: createInboxReplyDraftInputSchema,
        outputSchema: inboxReplyDraftWriteOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_inbox_reply_draft", inboxReplyDraftWriteOutputSchema, async () => {
          const { id, thread_id, ...params } = stripIdempotencyKey(args);
          return {
            inbox_reply_draft: await client.mailboxes.createInboxReplyDraft(
              id,
              thread_id,
              params,
              mutationOptions(args),
            ),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_list_inbox_reply_drafts", () => {
    server.registerTool(
      "shipmail_list_inbox_reply_drafts",
      {
        title: "List Inbox Reply Drafts",
        description:
          "List a conversation's reply drafts in every status (draft, sending, sent, invalidated, failed), newest first, at most 100. html, text and subject are null once the stored draft no longer exists.",
        inputSchema: listInboxReplyDraftsInputSchema,
        outputSchema: inboxReplyDraftListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, thread_id }) =>
        runTool("shipmail_list_inbox_reply_drafts", inboxReplyDraftListOutputSchema, async () => ({
          inbox_reply_drafts: await client.mailboxes.listInboxReplyDrafts(id, thread_id),
        })),
    );
  });

  registerIfAllowed("shipmail_get_inbox_reply_draft", () => {
    server.registerTool(
      "shipmail_get_inbox_reply_draft",
      {
        title: "Get Inbox Reply Draft",
        description:
          "Read one reply draft with its status, recipients, subject and stored html and text. Use it to check a draft before sending it.",
        inputSchema: getInboxReplyDraftInputSchema,
        outputSchema: inboxReplyDraftOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, thread_id, draft_id }) =>
        runTool("shipmail_get_inbox_reply_draft", inboxReplyDraftOutputSchema, async () => ({
          inbox_reply_draft: await client.mailboxes.getInboxReplyDraft(id, thread_id, draft_id),
        })),
    );
  });

  registerIfAllowed("shipmail_update_inbox_reply_draft", () => {
    server.registerTool(
      "shipmail_update_inbox_reply_draft",
      {
        title: "Update Inbox Reply Draft",
        description: `Replace the body, the files or the quote_history choice of a reply draft in status draft. This does not send email. Send html, text, attachments or quote_history; without html and text the body stays. The new body replaces the old one: html alone derives the text part, text alone makes a plain-text draft. Recipients, subject and reply headers stay derived from the source message, and the draft ID stays the same. Returns a conflict when the draft is not in status draft, when the thread changed since its expected_version (the draft becomes invalidated: read the thread again and create a new draft), when the draft changed concurrently, or when it belongs to the Shipmail Assistant. ${REPLY_DRAFT_HTML_RULES}`,
        inputSchema: updateInboxReplyDraftInputSchema,
        outputSchema: inboxReplyDraftWriteOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_inbox_reply_draft", inboxReplyDraftWriteOutputSchema, async () => {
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
        }),
    );
  });

  registerIfAllowed("shipmail_delete_inbox_reply_draft", () => {
    server.registerTool(
      "shipmail_delete_inbox_reply_draft",
      {
        title: "Delete Inbox Reply Draft",
        description:
          "Delete a reply draft in status draft, invalidated or failed, and remove it from the Drafts folder. Drafts that are sending or sent, and drafts that belong to the Shipmail Assistant, return a conflict.",
        inputSchema: deleteInboxReplyDraftInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_delete_inbox_reply_draft", acknowledgmentOutputSchema, async () => {
          await client.mailboxes.deleteInboxReplyDraft(
            args.id,
            args.thread_id,
            args.draft_id,
            mutationOptions(args),
          );
          return { result: { ok: true, id: args.draft_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_send_inbox_reply_draft", () => {
    server.registerTool(
      "shipmail_send_inbox_reply_draft",
      {
        title: "Send Approved Inbox Reply Draft",
        description:
          "Send one previously created safe reply draft. Pass expected_content_sha256 from the exact draft the user approved. Stale, edited, or concurrently updated drafts return a conflict. Set archive to true to archive the conversation after sending. This requires messages:write. The archive field can be pending, done, failed, cancelled, or not_requested.",
        inputSchema: sendInboxReplyDraftInputSchema,
        outputSchema: inboxReplyDraftSendOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_send_inbox_reply_draft", inboxReplyDraftSendOutputSchema, async () => ({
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
        })),
    );
  });

  registerIfAllowed("shipmail_reply_to_inbox_message", () => {
    server.registerTool(
      "shipmail_reply_to_inbox_message",
      {
        title: "Reply To Inbox Message",
        description:
          "Reply to a JMAP inbox message within its mailbox. Set archive to true to archive the conversation after sending. This requires messages:write. The archive field can be pending, done, failed, cancelled, or not_requested.",
        inputSchema: replyToInboxMessageInputSchema,
        outputSchema: messageOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_reply_to_inbox_message", messageOutputSchema, async () => {
          const { id, message_id, ...rest } = stripIdempotencyKey(args);
          return {
            message: await client.mailboxes.replyToInboxMessage(
              id,
              message_id,
              rest,
              mutationOptions(args),
            ),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_reply_to_inbox_thread", () => {
    server.registerTool(
      "shipmail_reply_to_inbox_thread",
      {
        title: "Reply To Inbox Thread",
        description:
          "Reply to a JMAP inbox thread within its mailbox. Set archive to true to archive the conversation after sending. This requires messages:write. The archive field can be pending, done, failed, cancelled, or not_requested.",
        inputSchema: replyToInboxThreadInputSchema,
        outputSchema: messageOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_reply_to_inbox_thread", messageOutputSchema, async () => {
          const { id, thread_id, ...rest } = stripIdempotencyKey(args);
          return {
            message: await client.mailboxes.replyToInboxThread(
              id,
              thread_id,
              rest,
              mutationOptions(args),
            ),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_update_inbox_message", () => {
    server.registerTool(
      "shipmail_update_inbox_message",
      {
        title: "Update Inbox Message",
        description: "Set read and/or starred state on one inbox message.",
        inputSchema: updateInboxMessageInputSchema,
        outputSchema: inboxMessageActionOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_inbox_message", inboxMessageActionOutputSchema, async () => {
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
        }),
    );
  });

  registerIfAllowed("shipmail_move_inbox_message", () => {
    server.registerTool(
      "shipmail_move_inbox_message",
      {
        title: "Move Inbox Message",
        description: "Move one inbox message to a system folder role or custom folder ID.",
        inputSchema: moveInboxMessageInputSchema,
        outputSchema: inboxMessageActionOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_move_inbox_message", inboxMessageActionOutputSchema, async () => {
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
        }),
    );
  });

  registerIfAllowed("shipmail_delete_inbox_message", () => {
    server.registerTool(
      "shipmail_delete_inbox_message",
      {
        title: "Delete Inbox Message",
        description:
          "Permanently delete one inbox message in Trash or Junk. Messages outside those folders cannot be deleted.",
        inputSchema: deleteInboxMessageInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_delete_inbox_message", acknowledgmentOutputSchema, async () => {
          await client.mailboxes.deleteInboxMessage(
            args.id,
            args.message_id,
            mutationOptions(args),
          );
          return { result: { ok: true, id: args.message_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_mailbox_aliases", () => {
    server.registerTool(
      "shipmail_list_mailbox_aliases",
      {
        title: "List Mailbox Aliases",
        description: "List the extra addresses that deliver to a mailbox.",
        inputSchema: getByIdInputSchema,
        outputSchema: mailboxAliasListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_list_mailbox_aliases", mailboxAliasListOutputSchema, async () => ({
          aliases: await client.mailboxes.listAliases(id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_mailbox_alias", () => {
    server.registerTool(
      "shipmail_create_mailbox_alias",
      {
        title: "Add Mailbox Alias",
        description:
          "Add an address that delivers to a mailbox, such as sales@ on the mailbox's domain or on another domain of the organization. Counts toward the plan's alias limit.",
        inputSchema: createMailboxAliasInputSchema,
        outputSchema: mailboxAliasOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_mailbox_alias", mailboxAliasOutputSchema, async () => ({
          alias: await client.mailboxes.createAlias(
            args.id,
            {
              address: args.address,
              ...(args.domain_id !== undefined ? { domain_id: args.domain_id } : {}),
            },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_delete_mailbox_alias", () => {
    server.registerTool(
      "shipmail_delete_mailbox_alias",
      {
        title: "Remove Mailbox Alias",
        description: "Remove an alias from a mailbox. Mail to that address stops arriving.",
        inputSchema: deleteMailboxAliasInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, alias_id }) =>
        runTool("shipmail_delete_mailbox_alias", acknowledgmentOutputSchema, async () => {
          await client.mailboxes.deleteAlias(id, alias_id);
          return { result: { ok: true, id: alias_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_mailbox_forwarding", () => {
    server.registerTool(
      "shipmail_list_mailbox_forwarding",
      {
        title: "List Mailbox Forwarding",
        description: "List pending and active forwarding destinations for a mailbox.",
        inputSchema: getByIdInputSchema,
        outputSchema: mailboxForwardingListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool(
          "shipmail_list_mailbox_forwarding",
          mailboxForwardingListOutputSchema,
          async () => ({ forwarding: await client.mailboxes.listForwarding(id) }),
        ),
    );
  });

  registerIfAllowed("shipmail_create_mailbox_forwarding", () => {
    server.registerTool(
      "shipmail_create_mailbox_forwarding",
      {
        title: "Add Mailbox Forwarding",
        description:
          "Send a confirmation email to a forwarding destination. Optionally filter by exact From address, delivery recipient, or both, or set rules_only so only inbox rules with a forward action send mail to it. Delivery begins after confirmation, keeps a local copy, and excludes spam. Bounces and automatic replies are not forwarded unless skip_automated is false.",
        inputSchema: createMailboxForwardingInputSchema,
        outputSchema: mailboxForwardingOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_create_mailbox_forwarding", mailboxForwardingOutputSchema, async () => ({
          forwarding: await client.mailboxes.createForwarding(
            args.id,
            {
              destination: args.destination,
              sender: args.sender ?? null,
              recipient: args.recipient ?? null,
              ...(args.rules_only === undefined ? {} : { rules_only: args.rules_only }),
              ...(args.skip_automated === undefined ? {} : { skip_automated: args.skip_automated }),
            },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_delete_mailbox_forwarding", () => {
    server.registerTool(
      "shipmail_delete_mailbox_forwarding",
      {
        title: "Remove Mailbox Forwarding",
        description:
          "Remove a pending or active mailbox forwarding destination. Refused while an inbox rule forwards to it: remove the forward action from that rule first.",
        inputSchema: deleteMailboxForwardingInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, forwarding_id }) =>
        runTool("shipmail_delete_mailbox_forwarding", acknowledgmentOutputSchema, async () => {
          await client.mailboxes.deleteForwarding(id, forwarding_id);
          return { result: { ok: true, id: forwarding_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_reset_mailbox_password", () => {
    server.registerTool(
      "shipmail_reset_mailbox_password",
      {
        title: "Reset Mailbox Password",
        description: "Reset a mailbox login password with the supplied replacement password.",
        inputSchema: resetPasswordInputSchema,
        outputSchema: mailboxOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_reset_mailbox_password", mailboxOutputSchema, async () => ({
          mailbox: await client.mailboxes.resetPassword(
            args.id,
            { password: args.password },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_set_auto_reply", () => {
    server.registerTool(
      "shipmail_set_auto_reply",
      {
        title: "Set Auto Reply",
        description: "Configure automatic replies to incoming mail for a mailbox.",
        inputSchema: autoReplyInputSchema,
        outputSchema: mailboxOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_set_auto_reply", mailboxOutputSchema, async () => ({
          mailbox: await client.mailboxes.updateAutoReply(
            args.id,
            {
              enabled: args.enabled,
              subject: args.subject,
              body: args.body,
              from_date: args.from_date,
              to_date: args.to_date,
            },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_get_mailbox_delivery_routing", () => {
    server.registerTool(
      "shipmail_get_mailbox_delivery_routing",
      {
        title: "Get Mailbox Delivery Routing",
        description:
          "Read how new messages sent to a mailbox's primary address are kept, delivered to one mailbox, or distributed among mailboxes. Aliases bypass this routing.",
        inputSchema: getByIdInputSchema,
        outputSchema: mailboxDeliveryRoutingOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool(
          "shipmail_get_mailbox_delivery_routing",
          mailboxDeliveryRoutingOutputSchema,
          async () => ({
            delivery_routing: await client.mailboxes.getDeliveryRouting(id),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_update_mailbox_delivery_routing", () => {
    server.registerTool(
      "shipmail_update_mailbox_delivery_routing",
      {
        title: "Update Mailbox Delivery Routing",
        description:
          "Choose where new primary-address conversations are delivered. Fixed and round-robin modes require an explicit fallback mailbox; out-of-office mailboxes are skipped for new selections.",
        inputSchema: updateMailboxDeliveryRoutingInputSchema,
        outputSchema: mailboxDeliveryRoutingOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool(
          "shipmail_update_mailbox_delivery_routing",
          mailboxDeliveryRoutingOutputSchema,
          async () => {
            const params =
              args.mode === "keep"
                ? { mode: "keep" as const }
                : args.mode === "fixed"
                  ? {
                      mode: "fixed" as const,
                      destination_mailbox_id: args.destination_mailbox_id,
                      fallback_mailbox_id: args.fallback_mailbox_id,
                    }
                  : {
                      mode: "round_robin" as const,
                      destination_mailbox_ids: args.destination_mailbox_ids,
                      fallback_mailbox_id: args.fallback_mailbox_id,
                    };
            return {
              delivery_routing: await client.mailboxes.updateDeliveryRouting(
                args.id,
                params,
                mutationOptions(args),
              ),
            };
          },
        ),
    );
  });

  registerIfAllowed("shipmail_inject_sandbox_inbound", () => {
    server.registerTool(
      "shipmail_inject_sandbox_inbound",
      {
        title: "Inject Sandbox Inbound Message",
        description:
          "Create a fake inbound message in isolated sandbox storage. Requires a test API key and never sends mail to the supplied addresses.",
        inputSchema: injectSandboxInboundInputSchema,
        outputSchema: messageOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_inject_sandbox_inbound", messageOutputSchema, async () => {
          const { id, ...rest } = stripIdempotencyKey(args);
          return {
            message: await client.mailboxes.injectSandboxInbound(id, rest, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_create_reply_scan", () => {
    server.registerTool(
      "shipmail_create_reply_scan",
      {
        title: "Create Historical Reply Scan",
        description:
          "Atomically capture a completed, snapshot-consistent set of reply-needed threads in a date window. Results are retained for 30 days.",
        inputSchema: createReplyScanInputSchema,
        outputSchema: replyScanOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_reply_scan", replyScanOutputSchema, async () => {
          const params = stripIdempotencyKey(args);
          return {
            reply_scan: await client.replyScans.create(params, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_get_reply_scan", () => {
    server.registerTool(
      "shipmail_get_reply_scan",
      {
        title: "Get Historical Reply Scan",
        description: "Retrieve completed historical reply scan metadata and its candidate count.",
        inputSchema: getReplyScanInputSchema,
        outputSchema: replyScanOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ scan_id }) =>
        runTool("shipmail_get_reply_scan", replyScanOutputSchema, async () => ({
          reply_scan: await client.replyScans.get(scan_id),
        })),
    );
  });

  registerIfAllowed("shipmail_list_reply_scan_results", () => {
    server.registerTool(
      "shipmail_list_reply_scan_results",
      {
        title: "List Historical Reply Scan Results",
        description: "Page through a completed historical reply scan using an opaque cursor.",
        inputSchema: listReplyScanResultsInputSchema,
        outputSchema: replyScanResultsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ scan_id, cursor, limit }) =>
        runTool("shipmail_list_reply_scan_results", replyScanResultsOutputSchema, async () => ({
          reply_scan_results: await client.replyScans.listResults(scan_id, { cursor, limit }),
        })),
    );
  });

  registerIfAllowed("shipmail_list_messages", () => {
    server.registerTool(
      "shipmail_list_messages",
      {
        title: "List Messages",
        description:
          "List recent messages by mailbox, organization-scoped client reference, or the batch_id of a batch send.",
        inputSchema: listMessagesInputSchema,
        outputSchema: messagesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async (args) =>
        runTool("shipmail_list_messages", messagesOutputSchema, async () => {
          // The input schema already requires one of the three filters.
          const { mailbox_id, client_reference, batch_id } = args;
          let params: ListMessagesParams;
          if (mailbox_id) params = { ...args, mailbox_id };
          else if (client_reference) params = { ...args, client_reference };
          else if (batch_id) params = { ...args, batch_id };
          else throw new ValidationError("Provide mailbox_id, client_reference or batch_id.");
          return client.messages.list(params);
        }),
    );
  });

  registerIfAllowed("shipmail_list_message_analytics", () => {
    server.registerTool(
      "shipmail_list_message_analytics",
      {
        title: "List Message Analytics",
        description:
          "List an organization-wide, analytics-safe message projection in stable updated_at order. The response excludes subjects, BCC addresses, headers, free-form metadata, attachment filenames, and message bodies. contact_addresses and caller-defined client_reference values may contain personal data.",
        inputSchema: listMessageAnalyticsInputSchema,
        outputSchema: messageAnalyticsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_message_analytics", messageAnalyticsOutputSchema, async () =>
          client.messages.listAnalytics(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_message", () => {
    server.registerTool(
      "shipmail_get_message",
      {
        title: "Get Message",
        description: "Fetch one message by ID.",
        inputSchema: getByIdInputSchema,
        outputSchema: messageOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async ({ id }) =>
        runTool("shipmail_get_message", messageOutputSchema, async () => ({
          message: await client.messages.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_compose_message_with_file", () => {
    server.registerTool(
      "shipmail_compose_message_with_file",
      {
        title: "Compose Message With File",
        description:
          "Open a review card for a conversation or library file when the host supports MCP Apps file handoff and widget tool calls. The component sends or schedules only after the user presses its action.",
        inputSchema: composeMessageWithFileInputSchema,
        outputSchema: attachmentComposerOutputSchema,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          openWorldHint: false,
        },
        _meta: {
          ui: { resourceUri: ATTACHMENT_COMPOSER_RESOURCE_URI },
          "openai/outputTemplate": ATTACHMENT_COMPOSER_RESOURCE_URI,
          "openai/widgetAccessible": true,
          "openai/fileParams": ["file"],
          "openai/toolInvocation/invoking": "Opening attachment review",
          "openai/toolInvocation/invoked": "Attachment ready for review",
        },
      },
      async ({ file, scheduled_at }) =>
        runTool("shipmail_compose_message_with_file", attachmentComposerOutputSchema, async () => ({
          ready: true,
          filename: file.file_name ?? "Selected file",
          scheduled: scheduled_at !== undefined,
        })),
    );
  });

  registerIfAllowed("shipmail_prepare_staged_attachment_upload", () => {
    server.registerTool(
      "shipmail_prepare_staged_attachment_upload",
      {
        title: "Prepare Staged Attachment Upload",
        description:
          "Create a five-minute, one-time raw upload URL bound to the mailbox, filename, content type, byte size, and SHA-256 digest. Compute the exact size and digest of the file, POST its unmodified bytes to upload_url with the declared Content-Type, and pass the returned sat_ ID in staged_attachment_ids when you send or save a draft. Use it only for a local file the user named for this message. Never put base64 bytes in tool arguments, invent a file URL or show the upload URL.",
        inputSchema: prepareStagedAttachmentUploadInputSchema,
        outputSchema: stagedAttachmentUploadPreparationOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          openWorldHint: false,
        },
        _meta: {
          "openai/widgetAccessible": true,
        },
      },
      async ({ mailbox_id, filename, content_type, size, sha256 }) =>
        runToolWithMeta(
          "shipmail_prepare_staged_attachment_upload",
          stagedAttachmentUploadPreparationOutputSchema,
          async () => {
            const prepared = await client.mailboxes.prepareStagedAttachmentUpload(mailbox_id, {
              filename,
              content_type,
              size,
              sha256,
            });
            return {
              structuredContent: {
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
              meta: { upload_url: prepared.upload_url },
            };
          },
        ),
    );
  });

  registerIfAllowed("shipmail_send_message", () => {
    server.registerTool(
      "shipmail_send_message",
      {
        title: "Send Message",
        description:
          "Send an email from a mailbox ID, with optional durable client correlation, scalar metadata, and validated safe headers. Give subject with html or text, or give template ({ id, version?, variables? }) to send a stored template; with template, omit subject, html and text. If the API key holds email to outside addresses for review and a recipient is outside the organization's domains, nothing is sent: the email is saved as a draft and the result carries held_message (object held_message) and a notice instead of message. Tell the user it was not sent; a person reviews and sends the draft from Shipmail. client_reference, metadata and track_reply are kept with the draft and applied when the person sends it; scheduled_at and headers are refused for a held send.",
        inputSchema: sendMessageInputSchema,
        outputSchema: sendResultOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
        _meta: {
          // The attachment review card calls this tool through window.openai.callTool after the
          // user presses its action button. Apps SDK hosts only permit widget-initiated calls to
          // tools that opt in, so without this the staged-attachment flow stops before sending.
          "openai/widgetAccessible": true,
        },
      },
      async (args) =>
        runTool("shipmail_send_message", sendResultOutputSchema, async () =>
          sendResult(
            await client.messages.send(
              toSendMessageParams(stripIdempotencyKey(args)),
              mutationOptions(args),
            ),
          ),
        ),
    );
  });

  registerIfAllowed("shipmail_send_message_batch", () => {
    server.registerTool(
      "shipmail_send_message_batch",
      {
        title: "Send Message Batch",
        description:
          "Send 1 to 50 emails in one call, each with the same fields as a single send. Each item gets its own result, in order: a sent or scheduled message, a held_message (nothing sent: saved as a draft for a person to review and send, with its client_reference, metadata and track_reply kept), or an error object with the item's index, status and error. A refused item does not stop the others. Every message records the returned batch_id; list threads by batch_id later to see who replied. Read the notice and tell the user which items were not sent.",
        inputSchema: sendMessageBatchInputSchema,
        outputSchema: messageBatchOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_send_message_batch", messageBatchOutputSchema, async () =>
          batchResult(
            await client.messages.sendBatch(
              { messages: args.messages.map(toSendMessageParams) },
              mutationOptions(args),
            ),
          ),
        ),
    );
  });

  registerIfAllowed("shipmail_list_scheduled_messages", () => {
    server.registerTool(
      "shipmail_list_scheduled_messages",
      {
        title: "List Scheduled Messages",
        description:
          "List future scheduled messages within your mailbox access. Set include_held to include undo-send holds that have not begun dispatch.",
        inputSchema: listScheduledMessagesInputSchema,
        outputSchema: scheduledMessagesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async (params) =>
        runTool("shipmail_list_scheduled_messages", scheduledMessagesOutputSchema, async () => ({
          scheduled_messages: await client.scheduledMessages.list(params),
        })),
    );
  });

  registerIfAllowed("shipmail_get_scheduled_message", () => {
    server.registerTool(
      "shipmail_get_scheduled_message",
      {
        title: "Get Scheduled Message",
        description:
          "Inspect one future scheduled message or undo-send hold in a mailbox you can access, including its recipients, body, and attachment metadata.",
        inputSchema: getScheduledMessageInputSchema,
        outputSchema: scheduledMessageOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async ({ id }) =>
        runTool("shipmail_get_scheduled_message", scheduledMessageOutputSchema, async () => ({
          scheduled_message: await client.scheduledMessages.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_update_scheduled_message", () => {
    server.registerTool(
      "shipmail_update_scheduled_message",
      {
        title: "Update Scheduled Message",
        description:
          "Replace the recipients, content, staged attachments, and delivery time of a future scheduled message in a mailbox you can access before dispatch begins.",
        inputSchema: updateScheduledMessageInputSchema,
        outputSchema: scheduledMessageOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_update_scheduled_message", scheduledMessageOutputSchema, async () => {
          const { id, ...params } = stripIdempotencyKey(args);
          return {
            scheduled_message: await client.scheduledMessages.update(
              id,
              params,
              mutationOptions(args),
            ),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_cancel_scheduled_message", () => {
    server.registerTool(
      "shipmail_cancel_scheduled_message",
      {
        title: "Cancel Scheduled Message",
        description:
          "Cancel one future scheduled message or undo-send hold in a mailbox you can access before dispatch begins. Delivery cannot be cancelled after dispatch starts.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_cancel_scheduled_message", acknowledgmentOutputSchema, async () => {
          await client.scheduledMessages.cancel(args.id, mutationOptions(args));
          return { result: { ok: true as const, id: args.id } };
        }),
    );
  });

  registerIfAllowed("shipmail_reply_to_message", () => {
    server.registerTool(
      "shipmail_reply_to_message",
      {
        title: "Reply To Message",
        description:
          "Reply to a stored Shipmail message whose ID starts with msg_. If the API key holds email to outside addresses for review and a recipient is outside the organization's domains, nothing is sent: the email is saved as a draft and the result carries held_message (object held_message) and a notice instead of message. Tell the user it was not sent; a person reviews and sends the draft from Shipmail. The draft keeps client_reference, metadata, track_reply and archive until the person sends it. Held sends refuse scheduled_at and headers. Set archive to true to archive the conversation after sending. This requires messages:write. The archive field can be pending, done, failed, cancelled, or not_requested.",
        inputSchema: replyToMessageInputSchema,
        outputSchema: sendResultOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_reply_to_message", sendResultOutputSchema, async () => {
          const { id, ...rest } = stripIdempotencyKey(args);
          return sendResult(await client.messages.reply(id, rest, mutationOptions(args)));
        }),
    );
  });

  registerIfAllowed("shipmail_respond_to_invitation", () => {
    server.registerTool(
      "shipmail_respond_to_invitation",
      {
        title: "Respond To Invitation",
        description:
          "Accept, tentatively accept or decline the calendar invitation a received message carries, by its msg_ ID. Stores the answer on the mailbox calendar and replies to the organizer only when the organizer sent the message. The message.received webhook's invitation field says which messages carry one.",
        inputSchema: respondToInvitationInputSchema,
        outputSchema: calendarInvitationResponseOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool(
          "shipmail_respond_to_invitation",
          calendarInvitationResponseOutputSchema,
          async () => ({
            invitation: await client.messages.respondToInvitation(args.id, {
              response: args.response,
            }),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_list_threads", () => {
    server.registerTool(
      "shipmail_list_threads",
      {
        title: "List Threads",
        description:
          "List thread summaries in a mailbox, or across the key's mailboxes with batch_id. Each row includes a thread ID, stable conversation_id, attention_state and attention_since. To find who has not replied to a batch since a date, pass batch_id, attention_state [waiting_on_them] and before.",
        inputSchema: listThreadsInputSchema,
        outputSchema: threadsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async (args) =>
        runTool("shipmail_list_threads", threadsOutputSchema, async () => {
          const { mailbox_id, batch_id, ...filters } = args;
          const params: ListThreadsParams | undefined = mailbox_id
            ? { ...filters, mailbox_id, batch_id }
            : batch_id
              ? { ...filters, batch_id }
              : undefined;
          if (!params) throw new ValidationError("Provide mailbox_id or batch_id.");
          return client.threads.list(params);
        }),
    );
  });

  registerIfAllowed("shipmail_get_thread", () => {
    server.registerTool(
      "shipmail_get_thread",
      {
        title: "Get Thread",
        description:
          "Fetch messages in a thread by conversation ID or mail-server thread ID. Each message includes its stable conversation_id.",
        inputSchema: getThreadInputSchema,
        outputSchema: threadMessagesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async (args) =>
        runTool("shipmail_get_thread", threadMessagesOutputSchema, async () => {
          const params: { mailbox_id: string; cursor?: string; limit: number } = {
            mailbox_id: args.mailbox_id,
            limit: args.limit,
          };
          if (args.cursor !== undefined) params.cursor = args.cursor;
          return client.threads.get(args.id, params);
        }),
    );
  });

  registerIfAllowed("shipmail_reply_to_thread", () => {
    server.registerTool(
      "shipmail_reply_to_thread",
      {
        title: "Reply To Thread",
        description:
          "Reply to a stored Shipmail thread within its required mailbox scope. Accepts a conversation ID or mail-server thread ID. If the API key holds email to outside addresses for review and a recipient is outside the organization's domains, nothing is sent: the email is saved as a draft and the result carries held_message (object held_message) and a notice instead of message. Tell the user it was not sent; a person reviews and sends the draft from Shipmail. The draft keeps client_reference, metadata, track_reply and archive until the person sends it. Held sends refuse scheduled_at and headers. Set archive to true to archive the conversation after sending. This requires messages:write. The archive field can be pending, done, failed, cancelled, or not_requested.",
        inputSchema: replyToThreadInputSchema,
        outputSchema: sendResultOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_reply_to_thread", sendResultOutputSchema, async () => {
          const { id, ...rest } = stripIdempotencyKey(args);
          return sendResult(await client.threads.reply(id, rest, mutationOptions(args)));
        }),
    );
  });

  registerIfAllowed("shipmail_list_members", () => {
    server.registerTool(
      "shipmail_list_members",
      {
        title: "List Members",
        description:
          "List organization members and their mailbox access. Selected mailbox IDs are limited to mailboxes visible to this API credential and may be partial.",
        inputSchema: listMembersInputSchema,
        outputSchema: membersOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_members", membersOutputSchema, async () =>
          client.members.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_member", () => {
    server.registerTool(
      "shipmail_get_member",
      {
        title: "Get Member",
        description:
          "Fetch an organization member and their mailbox access by ID. Selected mailbox IDs are limited to mailboxes visible to this API credential and may be partial.",
        inputSchema: getByIdInputSchema,
        outputSchema: memberOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_member", memberOutputSchema, async () => ({
          member: await client.members.get(id),
        })),
    );
  });

  const membersWriteNote =
    "Needs the members:write permission, which is opt-in and never part of a default. It acts with the authority of the person who approved this connection or created the API key.";

  registerIfAllowed("shipmail_list_member_invitations", () => {
    server.registerTool(
      "shipmail_list_member_invitations",
      {
        title: "List Member Invitations",
        description:
          "List pending invitations and work-address claims, including expired claims until they are canceled or replaced, newest first. Selected mailbox IDs are limited to mailboxes visible to this API credential and may be partial.",
        outputSchema: invitationsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async () =>
        runTool("shipmail_list_member_invitations", invitationsOutputSchema, async () =>
          client.members.listInvitations(),
        ),
    );
  });

  registerIfAllowed("shipmail_invite_member", () => {
    server.registerTool(
      "shipmail_invite_member",
      {
        title: "Invite Member",
        description: `Invite a person to the organization as an admin or member. The invitee receives an email and creates their own account; no credential is returned. The address may be their work address on one of the organization's domains or their personal email; with a work address they accept using a personal email or a Google account, never the work address. A work address without a mailbox on a domain whose mail Shipmail receives returns code=invite_no_mailbox. A work-address acceptance creates a claim. Review the claimant’s sign-in address before approving the claim. Share only the mailboxes they need with mailbox_ids; "all" is allowed only when the person behind this credential reads every mailbox and the credential is not restricted. Set manage_only for an Admin who sets up the organization without reading mail and without a seat. ${membersWriteNote}`,
        inputSchema: inviteMemberInputSchema,
        outputSchema: invitationOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_invite_member", invitationOutputSchema, async () => {
          const params: InviteMemberParams = {
            email: args.email,
            role: args.role,
            ...(args.mailbox_access === undefined ? {} : { mailbox_access: args.mailbox_access }),
            ...(args.mailbox_ids === undefined ? {} : { mailbox_ids: args.mailbox_ids }),
            ...(args.newsletter_role === undefined
              ? {}
              : { newsletter_role: args.newsletter_role }),
            ...(args.manage_only === undefined ? {} : { manage_only: args.manage_only }),
          };
          return { invitation: await client.members.invite(params, mutationOptions(args)) };
        }),
    );
  });

  registerIfAllowed("shipmail_cancel_member_invitation", () => {
    server.registerTool(
      "shipmail_cancel_member_invitation",
      {
        title: "Cancel Member Invitation",
        description: `Cancel an unclaimed invitation or remove an expired claim from the list. ${membersWriteNote}`,
        inputSchema: getByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id }) =>
        runTool("shipmail_cancel_member_invitation", acknowledgmentOutputSchema, async () => {
          await client.members.cancelInvitation(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  for (const decision of ["approve", "reject"]) {
    const approve = decision === "approve";
    const name = approve
      ? "shipmail_approve_member_invitation"
      : "shipmail_reject_member_invitation";
    registerIfAllowed(name, () => {
      server.registerTool(
        name,
        {
          title: approve ? "Approve Member Invitation" : "Reject Member Invitation",
          description: approve
            ? `Approve a work-address claim and grant the invitation's role and access. Ask the person who knows the colleague to confirm that the claimant's sign-in address belongs to them. ${membersWriteNote}`
            : `Reject a work-address claim and cancel the invitation. Send a new invitation if needed. ${membersWriteNote}`,
          inputSchema: getByIdInputSchema,
          outputSchema: acknowledgmentOutputSchema,
          annotations: {
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: false,
            openWorldHint: false,
          },
        },
        async ({ id }) =>
          runTool(name, acknowledgmentOutputSchema, async () => {
            if (approve) await client.members.approveInvitation(id);
            else await client.members.rejectInvitation(id);
            return { result: { ok: true, id } };
          }),
      );
    });
  }

  registerIfAllowed("shipmail_grant_member_mailbox_access", () => {
    server.registerTool(
      "shipmail_grant_member_mailbox_access",
      {
        title: "Share Mailbox With Member",
        description: `Share one mailbox with a member who has selected mailbox access. You can only share mailboxes the person behind this credential reads. Sharing an already shared mailbox changes nothing. ${membersWriteNote}`,
        inputSchema: memberMailboxAccessInputSchema,
        outputSchema: memberOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, mailbox_id }) =>
        runTool("shipmail_grant_member_mailbox_access", memberOutputSchema, async () => ({
          member: await client.members.grantMailboxAccess(id, mailbox_id),
        })),
    );
  });

  registerIfAllowed("shipmail_revoke_member_mailbox_access", () => {
    server.registerTool(
      "shipmail_revoke_member_mailbox_access",
      {
        title: "Unshare Mailbox From Member",
        description: `Stop sharing one mailbox with a member. Their credentials that reached only through that mailbox are revoked. Removing a mailbox that is not shared changes nothing. ${membersWriteNote}`,
        inputSchema: memberMailboxAccessInputSchema,
        outputSchema: memberOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id, mailbox_id }) =>
        runTool("shipmail_revoke_member_mailbox_access", memberOutputSchema, async () => ({
          member: await client.members.revokeMailboxAccess(id, mailbox_id),
        })),
    );
  });

  registerIfAllowed("shipmail_list_webhooks", () => {
    server.registerTool(
      "shipmail_list_webhooks",
      {
        title: "List Webhooks",
        description: "List webhook endpoints configured for the organization.",
        inputSchema: listWebhooksInputSchema,
        outputSchema: webhooksOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_webhooks", webhooksOutputSchema, async () =>
          client.webhooks.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_webhook", () => {
    server.registerTool(
      "shipmail_get_webhook",
      {
        title: "Get Webhook",
        description: "Fetch webhook endpoint configuration by ID.",
        inputSchema: getByIdInputSchema,
        outputSchema: webhookOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_webhook", webhookOutputSchema, async () => ({
          webhook: await client.webhooks.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_webhook", () => {
    server.registerTool(
      "shipmail_create_webhook",
      {
        title: "Create Webhook",
        description:
          "Create a webhook endpoint. Its signing secret appears once in the tool result and conversation log. Optional authorization is sent as the Authorization header of every delivery, and optional standard_webhooks_secret signs every delivery the way Standard Webhooks receivers such as Grok automations check. Both are write-only and never echoed back, but the values you pass appear in the conversation log.",
        inputSchema: createWebhookInputSchema,
        outputSchema: webhookWithSecretOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_create_webhook", webhookWithSecretOutputSchema, async () => ({
          webhook: await client.webhooks.create(stripIdempotencyKey(args), mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_update_webhook", () => {
    server.registerTool(
      "shipmail_update_webhook",
      {
        title: "Update Webhook",
        description:
          "Update webhook URL, subscribed events, description, active state, mailbox and domain filter, the Authorization header sent with deliveries, the Standard Webhooks signing secret, whether message.received carries reply_text, whether it skips unauthenticated senders, or the senders it is limited to. A URL change redirects future deliveries. authorization and standard_webhooks_secret are write-only and never echoed back; null removes them.",
        inputSchema: updateWebhookInputSchema,
        outputSchema: webhookOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_update_webhook", webhookOutputSchema, async () => {
          const update: {
            url?: string;
            events?: typeof args.events;
            description?: string | null;
            active?: boolean;
            mailbox_ids?: string[] | null;
            domain_ids?: string[] | null;
            authorization?: string | null;
            standard_webhooks_secret?: string | null;
            include_reply_text?: boolean;
            authenticated_senders_only?: boolean;
            allowed_senders?: string[] | null;
          } = {};
          if (args.url !== undefined) update.url = args.url;
          if (args.events !== undefined) update.events = args.events;
          if (args.description !== undefined) update.description = args.description;
          if (args.active !== undefined) update.active = args.active;
          if (args.mailbox_ids !== undefined) update.mailbox_ids = args.mailbox_ids;
          if (args.domain_ids !== undefined) update.domain_ids = args.domain_ids;
          if (args.authorization !== undefined) update.authorization = args.authorization;
          if (args.standard_webhooks_secret !== undefined) {
            update.standard_webhooks_secret = args.standard_webhooks_secret;
          }
          if (args.include_reply_text !== undefined) {
            update.include_reply_text = args.include_reply_text;
          }
          if (args.authenticated_senders_only !== undefined) {
            update.authenticated_senders_only = args.authenticated_senders_only;
          }
          if (args.allowed_senders !== undefined) update.allowed_senders = args.allowed_senders;
          return {
            webhook: await client.webhooks.update(args.id, update, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_delete_webhook", () => {
    server.registerTool(
      "shipmail_delete_webhook",
      {
        title: "Delete Webhook",
        description: "Delete a webhook endpoint. This is destructive.",
        inputSchema: getByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async ({ id }) =>
        runTool("shipmail_delete_webhook", acknowledgmentOutputSchema, async () => {
          await client.webhooks.delete(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  registerIfAllowed("shipmail_rotate_webhook_secret", () => {
    server.registerTool(
      "shipmail_rotate_webhook_secret",
      {
        title: "Rotate Webhook Secret",
        description:
          "Rotate a webhook signing secret. Integrations using the old secret stop verifying after previous_secret_expires_at. The replacement appears once in the conversation log.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: webhookSecretOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_rotate_webhook_secret", webhookSecretOutputSchema, async () =>
          client.webhooks.rotateSecret(args.id, mutationOptions(args)),
        ),
    );
  });

  registerIfAllowed("shipmail_test_webhook", () => {
    server.registerTool(
      "shipmail_test_webhook",
      {
        title: "Test Webhook",
        description: "Queue a test event for a webhook endpoint.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: webhookTestOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_test_webhook", webhookTestOutputSchema, async () =>
          client.webhooks.test(args.id, mutationOptions(args)),
        ),
    );
  });

  registerIfAllowed("shipmail_list_webhook_deliveries", () => {
    server.registerTool(
      "shipmail_list_webhook_deliveries",
      {
        title: "List Webhook Deliveries",
        description: "List delivery attempts for a webhook endpoint.",
        inputSchema: listWebhookDeliveriesInputSchema,
        outputSchema: webhookDeliveriesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_webhook_deliveries", webhookDeliveriesOutputSchema, async () => {
          const params: {
            status?: string;
            event_type?: string;
            cursor?: string;
            limit: number;
          } = { limit: args.limit };
          if (args.status !== undefined) params.status = args.status;
          if (args.event_type !== undefined) params.event_type = args.event_type;
          if (args.cursor !== undefined) params.cursor = args.cursor;
          return client.webhooks.listDeliveries(args.id, params);
        }),
    );
  });

  registerIfAllowed("shipmail_get_webhook_delivery", () => {
    server.registerTool(
      "shipmail_get_webhook_delivery",
      {
        title: "Get Webhook Delivery",
        description: "Fetch one webhook delivery, including its payload and replay source.",
        inputSchema: getWebhookDeliveryInputSchema,
        outputSchema: webhookDeliveryDetailOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_get_webhook_delivery", webhookDeliveryDetailOutputSchema, async () => ({
          webhook_delivery: await client.webhooks.getDelivery(args.id, args.delivery_id),
        })),
    );
  });

  registerIfAllowed("shipmail_replay_webhook_delivery", () => {
    server.registerTool(
      "shipmail_replay_webhook_delivery",
      {
        title: "Replay Webhook Delivery",
        description: "Queue one failed webhook delivery again.",
        inputSchema: replayWebhookDeliveryInputSchema,
        outputSchema: webhookDeliveryDetailOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool(
          "shipmail_replay_webhook_delivery",
          webhookDeliveryDetailOutputSchema,
          async () => ({
            webhook_delivery: await client.webhooks.replayDelivery(
              args.id,
              args.delivery_id,
              mutationOptions(args),
            ),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_list_event_queues", () => {
    server.registerTool(
      "shipmail_list_event_queues",
      {
        title: "List Event Queues",
        description:
          "List event queues configured for the organization. An event queue stores the same events a webhook would deliver, for an agent to read with its API key instead of receiving them at a public URL.",
        inputSchema: listEventQueuesInputSchema,
        outputSchema: eventQueuesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async (args) =>
        runTool("shipmail_list_event_queues", eventQueuesOutputSchema, async () =>
          client.eventQueues.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_event_queue", () => {
    server.registerTool(
      "shipmail_get_event_queue",
      {
        title: "Get Event Queue",
        description: "Fetch an event queue's configuration by its evq_ ID.",
        inputSchema: getByIdInputSchema,
        outputSchema: eventQueueOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async ({ id }) =>
        runTool("shipmail_get_event_queue", eventQueueOutputSchema, async () => ({
          event_queue: await client.eventQueues.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_event_queue", () => {
    server.registerTool(
      "shipmail_create_event_queue",
      {
        title: "Create Event Queue",
        description:
          "Create an event queue: it stores the chosen events (message.received, message.bounced, booking events, reply.overdue and the rest of the webhook events) for you to read with your API key, so no public URL is needed. It only gets events that happen after it is created. Up to 10 per organization. There is no update: delete and recreate to change a filter.",
        inputSchema: createEventQueueInputSchema,
        outputSchema: eventQueueOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_event_queue", eventQueueOutputSchema, async () => ({
          event_queue: await client.eventQueues.create(
            stripIdempotencyKey(args),
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_delete_event_queue", () => {
    server.registerTool(
      "shipmail_delete_event_queue",
      {
        title: "Delete Event Queue",
        description: "Delete an event queue and every event it still holds. This is destructive.",
        inputSchema: getByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id }) =>
        runTool("shipmail_delete_event_queue", acknowledgmentOutputSchema, async () => {
          await client.eventQueues.delete(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_event_queue_events", () => {
    server.registerTool(
      "shipmail_list_event_queue_events",
      {
        title: "List Event Queue Events",
        description:
          "Read the oldest unacknowledged events of an event queue, oldest first. Each event is the same envelope a webhook delivery carries (version, event_id, event_type, created_at, test, data). Reading changes nothing: handle the events, then acknowledge their event_id values, and read again while has_more is true. Delivery is at least once, so skip event_id values already handled. Events not acknowledged within 30 days are deleted.",
        inputSchema: listEventQueueEventsInputSchema,
        outputSchema: eventQueueEventsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async (args) =>
        runTool("shipmail_list_event_queue_events", eventQueueEventsOutputSchema, async () =>
          client.eventQueues.listEvents(
            args.id,
            args.limit !== undefined ? { limit: args.limit } : undefined,
          ),
        ),
    );
  });

  registerIfAllowed("shipmail_ack_event_queue_events", () => {
    server.registerTool(
      "shipmail_ack_event_queue_events",
      {
        title: "Acknowledge Event Queue Events",
        description:
          "Acknowledge handled events by their event_id, which deletes them from the event queue. Idempotent: unknown or already acknowledged IDs are ignored. Returns how many events were deleted.",
        inputSchema: ackEventQueueEventsInputSchema,
        outputSchema: eventQueueAckOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_ack_event_queue_events", eventQueueAckOutputSchema, async () =>
          client.eventQueues.ack(args.id, args.event_ids),
        ),
    );
  });

  registerIfAllowed("shipmail_list_suppressions", () => {
    server.registerTool(
      "shipmail_list_suppressions",
      {
        title: "List Suppressions",
        description:
          "List suppressed recipients and newsletter opt-outs, newest first. source tells them apart. A suppression (source suppression) has a reason (hard_bounce, complaint, soft_bounce or manual), a scope (all blocks every send, though email a person writes from a mailbox ignores a soft_bounce entry; a complaint blocks only its own kind of email: marketing for newsletters, transactional for application senders, mailbox for mail sent from a mailbox) and expires_at (null when permanent; soft-bounce pauses last 30 days). An opt-out (source newsletter_optout, reason unsubscribe, scope marketing) is the reader's own choice, with newsletter_id and test_send; only resubscribing the subscriber lifts it. Filter with reason and scope.",
        inputSchema: listSuppressionsInputSchema,
        outputSchema: suppressionsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_suppressions", suppressionsOutputSchema, async () => {
          const params: {
            limit: number;
            cursor?: string;
            scope?: SuppressionScope;
            reason?: SuppressionListReason;
          } = {
            limit: args.limit,
          };
          if (args.cursor !== undefined) params.cursor = args.cursor;
          if (args.scope !== undefined) params.scope = args.scope;
          if (args.reason !== undefined) params.reason = args.reason;
          return client.suppressions.list(params);
        }),
    );
  });

  registerIfAllowed("shipmail_add_suppression", () => {
    server.registerTool(
      "shipmail_add_suppression",
      {
        title: "Add Suppression",
        description:
          "Suppress an email address so nothing more is sent to it (reason manual). scope all (the default) blocks every send; marketing blocks newsletter sends only. If an active entry already covers the address it is returned, with its scope widened to all when asked; a permanent entry is never shortened.",
        inputSchema: addSuppressionInputSchema,
        outputSchema: suppressionOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ email, scope }) =>
        runTool("shipmail_add_suppression", suppressionOutputSchema, async () => ({
          suppression: await client.suppressions.create(
            scope === undefined ? { email } : { email, scope },
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_remove_suppression", () => {
    server.registerTool(
      "shipmail_remove_suppression",
      {
        title: "Remove Suppression",
        description:
          "Remove the bounce, complaint or manual suppression of one email address. A newsletter opt-out is the reader's consent and is never removed here: when the address also has one, the result says newsletter_optout_remains true; when it has only an opt-out, the call fails with a conflict. Only lifting the opt-out with fresh consent, or resubscribing the subscriber, removes it.",
        inputSchema: removeSuppressionInputSchema,
        outputSchema: removeSuppressionOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ email }) =>
        runTool("shipmail_remove_suppression", removeSuppressionOutputSchema, async () => {
          const removal = await client.suppressions.remove(email);
          if (removal === undefined) {
            return { result: { ok: true, id: email, newsletter_optout_remains: false } };
          }
          return {
            result: {
              ok: true,
              id: removal.email_address,
              newsletter_optout_remains: removal.newsletter_optout_remains,
              message: removal.message,
            },
          };
        }),
    );
  });

  registerIfAllowed("shipmail_remove_suppressions_batch", () => {
    server.registerTool(
      "shipmail_remove_suppressions_batch",
      {
        title: "Remove Suppressions in Bulk",
        description:
          "Remove the bounce, complaint or manual suppressions of up to 500 email addresses in one call, each as a single removal would. Returns one result per distinct address, in input order: removed, not_found, skipped_consent_opt_out (the address only has a newsletter opt-out, the reader's consent, which is never removed here) or failed (retry that address). newsletter_optout_remains is true when an opt-out still blocks newsletters to the address.",
        inputSchema: removeSuppressionsBatchInputSchema,
        outputSchema: removeSuppressionsBatchOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ emails }) =>
        runTool(
          "shipmail_remove_suppressions_batch",
          removeSuppressionsBatchOutputSchema,
          async () => client.suppressions.removeBatch({ emails }),
        ),
    );
  });

  registerIfAllowed("shipmail_resubscribe_newsletter_opt_out", () => {
    server.registerTool(
      "shipmail_resubscribe_newsletter_opt_out",
      {
        title: "Lift Newsletter Opt-Out",
        description:
          "Lift the organization-wide newsletter opt-out of an email address, which may be in no audience, after the reader opted in again. consent_source records where and how, and is kept with the time. Audience statuses do not change: resubscribe an unsubscribed subscriber in their audience. Fails with a conflict while a bounce, complaint or manual suppression blocks newsletters to the address, and with not found when it has no opt-out. Needs audiences:write and a key not limited to some audiences.",
        inputSchema: resubscribeNewsletterOptOutInputSchema,
        outputSchema: newsletterOptOutLiftOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      async ({ email, consent_source }) =>
        runTool(
          "shipmail_resubscribe_newsletter_opt_out",
          newsletterOptOutLiftOutputSchema,
          async () => ({
            lift: await client.suppressions.resubscribe(email, { consent_source }),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_list_customers", () => {
    server.registerTool(
      "shipmail_list_customers",
      {
        title: "List Customers",
        description:
          "List customers. Filter by an exact email or domain identifier, by an external ID (external_source with external_id), by a tag, or search name, company and identifiers with q; filters combine. Each customer carries its reply time (service_level_id), tags, notes, fields, identifiers and external IDs.",
        inputSchema: listCustomersInputSchema,
        outputSchema: customersOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_customers", customersOutputSchema, async () =>
          client.customers.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_customer", () => {
    server.registerTool(
      "shipmail_get_customer",
      {
        title: "Get Customer",
        description: "Fetch one customer by ID, such as the customer_id of an inbox conversation.",
        inputSchema: getByIdInputSchema,
        outputSchema: customerOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_customer", customerOutputSchema, async () => ({
          customer: await client.customers.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_customer", () => {
    server.registerTool(
      "shipmail_create_customer",
      {
        title: "Create Customer",
        description:
          "Create a customer with its email addresses or domains. Conversations from a matching, verified sender get the customer's reply time, notes and fields. An address or domain owned by another customer is refused with identifier_conflict.",
        inputSchema: createCustomerInputSchema,
        outputSchema: customerOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_customer", customerOutputSchema, async () => ({
          customer: await client.customers.create(stripIdempotencyKey(args), mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_update_customer", () => {
    server.registerTool(
      "shipmail_update_customer",
      {
        title: "Update Customer",
        description:
          "Change a customer. Only the properties you pass change; identifiers, external_ids, fields and tags replace the stored set when given. Changing service_level_id moves the reply clocks of the customer's open conversations.",
        inputSchema: updateCustomerInputSchema,
        outputSchema: customerOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_customer", customerOutputSchema, async () => {
          const { id, ...params } = stripIdempotencyKey(args);
          return {
            customer: await client.customers.update(id, params, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_delete_customer", () => {
    server.registerTool(
      "shipmail_delete_customer",
      {
        title: "Delete Customer",
        description:
          "Delete a customer with its identifiers and external IDs. Its conversations fall back to the mailbox default reply time. This is destructive.",
        inputSchema: getByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id }) =>
        runTool("shipmail_delete_customer", acknowledgmentOutputSchema, async () => {
          await client.customers.remove(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  registerIfAllowed("shipmail_upsert_customer_by_external_id", () => {
    server.registerTool(
      "shipmail_upsert_customer_by_external_id",
      {
        title: "Upsert Customer by External ID",
        description:
          "Create or update the customer a CRM or billing system knows by source and external_id. Calling it again with the same values changes nothing. An address or domain owned by another customer is refused with identifier_conflict and that customer's ID; it is never moved.",
        inputSchema: upsertCustomerInputSchema,
        outputSchema: customerOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_upsert_customer_by_external_id", customerOutputSchema, async () => {
          const { source, external_id, ...params } = stripIdempotencyKey(args);
          return {
            customer: await client.customers.upsertByExternalId(
              source,
              external_id,
              params,
              mutationOptions(args),
            ),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_list_service_levels", () => {
    server.registerTool(
      "shipmail_list_service_levels",
      {
        title: "List Reply Times",
        description:
          "List the reply times a customer can have: each promises a reply within reply_target_minutes, counted inside business_hours when set.",
        outputSchema: serviceLevelsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async () =>
        runTool("shipmail_list_service_levels", serviceLevelsOutputSchema, async () =>
          client.customers.listServiceLevels(),
        ),
    );
  });

  registerIfAllowed("shipmail_list_customer_fields", () => {
    server.registerTool(
      "shipmail_list_customer_fields",
      {
        title: "List Customer Fields",
        description: "List the custom fields a customer can carry, with their key, label and type.",
        outputSchema: customerFieldsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async () =>
        runTool("shipmail_list_customer_fields", customerFieldsOutputSchema, async () =>
          client.customers.listFields(),
        ),
    );
  });

  registerIfAllowed("shipmail_list_templates", () => {
    server.registerTool(
      "shipmail_list_templates",
      {
        title: "List Templates",
        description:
          "List stored email templates. Each has a draft (subject, html, text, fallbacks), the {{key}} variables it uses, published_version (the version sends use, null until published) and has_unpublished_changes.",
        inputSchema: listTemplatesInputSchema,
        outputSchema: templatesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_templates", templatesOutputSchema, async () =>
          client.templates.list(
            args.cursor === undefined
              ? { limit: args.limit }
              : { limit: args.limit, cursor: args.cursor },
          ),
        ),
    );
  });

  registerIfAllowed("shipmail_get_template", () => {
    server.registerTool(
      "shipmail_get_template",
      {
        title: "Get Template",
        description:
          "Get one template's draft, its variables (required ones have no fallback and must be passed on every send) and its published version.",
        inputSchema: templateByIdInputSchema,
        outputSchema: templateOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_template", templateOutputSchema, async () => ({
          template: await client.templates.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_template", () => {
    server.registerTool(
      "shipmail_create_template",
      {
        title: "Create Template",
        description:
          "Create an email template. subject, html and text may use {{key}} variables; fallbacks gives a default per key, and a key without one must be passed on every send. Values are inserted as text, never as HTML. The template is a draft until published: set publish to true, or publish it later, before sending it.",
        inputSchema: createTemplateInputSchema,
        outputSchema: templateOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_template", templateOutputSchema, async () => ({
          template: await client.templates.create(stripIdempotencyKey(args), mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_update_template", () => {
    server.registerTool(
      "shipmail_update_template",
      {
        title: "Update Template",
        description:
          "Change a template's draft: name, subject, html, text or fallbacks. Sends keep using the published version until the template is published again. Null removes html or text; at least one must remain.",
        inputSchema: updateTemplateInputSchema,
        outputSchema: templateOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_template", templateOutputSchema, async () => {
          const { id, ...update } = stripIdempotencyKey(args);
          return {
            template: await client.templates.update(id, update, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_delete_template", () => {
    server.registerTool(
      "shipmail_delete_template",
      {
        title: "Delete Template",
        description:
          "Delete a template and all its versions. Sends that name it fail afterwards. This is destructive.",
        inputSchema: templateByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id }) =>
        runTool("shipmail_delete_template", acknowledgmentOutputSchema, async () => {
          await client.templates.delete(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  registerIfAllowed("shipmail_publish_template", () => {
    server.registerTool(
      "shipmail_publish_template",
      {
        title: "Publish Template",
        description:
          "Publish a template's draft as its next version. Sends that do not pin a version use it from then on. Earlier versions stay available.",
        inputSchema: idempotentTemplateByIdInputSchema,
        outputSchema: templateOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_publish_template", templateOutputSchema, async () => ({
          template: await client.templates.publish(args.id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_preview_template", () => {
    server.registerTool(
      "shipmail_preview_template",
      {
        title: "Preview Template",
        description:
          "Render a template with variables and return the subject, html and text a send would use. Renders the draft unless version is given. Nothing is stored or sent. A missing required variable fails with the keys it needs.",
        inputSchema: previewTemplateInputSchema,
        outputSchema: renderedTemplateOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, variables, version }) =>
        runTool("shipmail_preview_template", renderedTemplateOutputSchema, async () => ({
          rendered_template: await client.templates.render(id, { variables, version }),
        })),
    );
  });

  registerIfAllowed("shipmail_list_template_versions", () => {
    server.registerTool(
      "shipmail_list_template_versions",
      {
        title: "List Template Versions",
        description:
          "List a template's published versions, newest first. Each is an immutable snapshot of subject, html, text and fallbacks.",
        inputSchema: listTemplateVersionsInputSchema,
        outputSchema: templateVersionsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_template_versions", templateVersionsOutputSchema, async () =>
          client.templates.listVersions(
            args.id,
            args.cursor === undefined
              ? { limit: args.limit }
              : { limit: args.limit, cursor: args.cursor },
          ),
        ),
    );
  });

  registerIfAllowed("shipmail_get_template_version", () => {
    server.registerTool(
      "shipmail_get_template_version",
      {
        title: "Get Template Version",
        description: "Get one published version of a template.",
        inputSchema: templateVersionInputSchema,
        outputSchema: templateVersionOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, version }) =>
        runTool("shipmail_get_template_version", templateVersionOutputSchema, async () => ({
          template_version: await client.templates.getVersion(id, version),
        })),
    );
  });

  registerIfAllowed("shipmail_restore_template_version", () => {
    server.registerTool(
      "shipmail_restore_template_version",
      {
        title: "Restore Template Version",
        description:
          "Copy a published version into the template's draft, replacing the current draft. It does not publish: publish the template to make sends use it.",
        inputSchema: restoreTemplateVersionInputSchema,
        outputSchema: templateOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_restore_template_version", templateOutputSchema, async () => ({
          template: await client.templates.restoreVersion(
            args.id,
            args.version,
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_list_newsletters", () => {
    server.registerTool(
      "shipmail_list_newsletters",
      {
        title: "List Newsletters",
        description: "List newsletter drafts and sends in the authenticated Shipmail organization.",
        inputSchema: listNewslettersInputSchema,
        outputSchema: newslettersOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_newsletters", newslettersOutputSchema, async () =>
          client.newsletters.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_list_newsletter_domains", () => {
    server.registerTool(
      "shipmail_list_newsletter_domains",
      {
        title: "List Newsletter Domains",
        description:
          "List configured newsletter sending domains and their verification status in the authenticated Shipmail organization.",
        inputSchema: listNewslettersInputSchema,
        outputSchema: newsletterDomainsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_newsletter_domains", newsletterDomainsOutputSchema, async () =>
          client.newsletters.domains.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_newsletter_domain", () => {
    server.registerTool(
      "shipmail_get_newsletter_domain",
      {
        title: "Get Newsletter Domain",
        description:
          "Get one newsletter sending domain with its verification status and the DNS records to publish.",
        inputSchema: getNewsletterDomainInputSchema,
        outputSchema: newsletterDomainOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_newsletter_domain", newsletterDomainOutputSchema, async () => ({
          newsletter_domain: await client.newsletters.domains.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_newsletter_domain", () => {
    server.registerTool(
      "shipmail_create_newsletter_domain",
      {
        title: "Create Newsletter Domain",
        description:
          "Set up a newsletter sending subdomain of a domain you own. Returns the domain with dns_records: publish them at the DNS host, then verify the domain. Calling it again for a setup that stopped part way resumes it.",
        inputSchema: createNewsletterDomainInputSchema,
        outputSchema: newsletterDomainOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_newsletter_domain", newsletterDomainOutputSchema, async () => ({
          newsletter_domain: await client.newsletters.domains.create(
            stripIdempotencyKey(args),
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_verify_newsletter_domain", () => {
    server.registerTool(
      "shipmail_verify_newsletter_domain",
      {
        title: "Verify Newsletter Domain",
        description:
          "Check a newsletter domain's published DNS records now and return it with the status of each record. DNS can take minutes to propagate; call again later if a record is still pending.",
        inputSchema: newsletterDomainByIdInputSchema,
        outputSchema: newsletterDomainOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_verify_newsletter_domain", newsletterDomainOutputSchema, async () => ({
          newsletter_domain: await client.newsletters.domains.verify(
            args.id,
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_delete_newsletter_domain", () => {
    server.registerTool(
      "shipmail_delete_newsletter_domain",
      {
        title: "Delete Newsletter Domain",
        description:
          "Delete a newsletter sending domain. Refused while a draft or active newsletter uses it.",
        inputSchema: newsletterDomainByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id }) =>
        runTool("shipmail_delete_newsletter_domain", acknowledgmentOutputSchema, async () => {
          await client.newsletters.domains.delete(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_newsletter_sender_identities", () => {
    server.registerTool(
      "shipmail_list_newsletter_sender_identities",
      {
        title: "List Newsletter Sender Identities",
        description: "List configured newsletter sender identities and their IDs.",
        inputSchema: listNewslettersInputSchema,
        outputSchema: newsletterSenderIdentitiesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool(
          "shipmail_list_newsletter_sender_identities",
          newsletterSenderIdentitiesOutputSchema,
          async () => client.newsletters.senderIdentities.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_newsletter_sender_identity", () => {
    server.registerTool(
      "shipmail_get_newsletter_sender_identity",
      {
        title: "Get Newsletter Sender Identity",
        description:
          "Get one newsletter sender identity: its From name and address, business name, footer, domain status and whether it is the default.",
        inputSchema: getNewsletterSenderIdentityInputSchema,
        outputSchema: newsletterSenderIdentityOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool(
          "shipmail_get_newsletter_sender_identity",
          newsletterSenderIdentityOutputSchema,
          async () => ({
            newsletter_sender_identity: await client.newsletters.senderIdentities.get(id),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_create_newsletter_sender_identity", () => {
    server.registerTool(
      "shipmail_create_newsletter_sender_identity",
      {
        title: "Create Newsletter Sender Identity",
        description:
          "Create the From name, business name and footer newsletters are sent with, on a newsletter domain. The organization's first identity becomes the default unless make_default is false; make_default true makes this one the default.",
        inputSchema: createNewsletterSenderIdentityInputSchema,
        outputSchema: newsletterSenderIdentityOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool(
          "shipmail_create_newsletter_sender_identity",
          newsletterSenderIdentityOutputSchema,
          async () => ({
            newsletter_sender_identity: await client.newsletters.senderIdentities.create(
              stripIdempotencyKey(args),
              mutationOptions(args),
            ),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_update_newsletter_sender_identity", () => {
    server.registerTool(
      "shipmail_update_newsletter_sender_identity",
      {
        title: "Update Newsletter Sender Identity",
        description:
          "Change a sender identity. Fields left out keep their value. make_default true makes it the default; false stops it being the default; left out, the default is unchanged.",
        inputSchema: updateNewsletterSenderIdentityInputSchema,
        outputSchema: newsletterSenderIdentityOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool(
          "shipmail_update_newsletter_sender_identity",
          newsletterSenderIdentityOutputSchema,
          async () => {
            const { id, idempotency_key: _key, ...params } = args;
            return {
              newsletter_sender_identity: await client.newsletters.senderIdentities.update(
                id,
                params,
                mutationOptions(args),
              ),
            };
          },
        ),
    );
  });

  registerIfAllowed("shipmail_delete_newsletter_sender_identity", () => {
    server.registerTool(
      "shipmail_delete_newsletter_sender_identity",
      {
        title: "Delete Newsletter Sender Identity",
        description: "Delete a sender identity. Refused while a newsletter uses it.",
        inputSchema: newsletterSenderIdentityByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id }) =>
        runTool(
          "shipmail_delete_newsletter_sender_identity",
          acknowledgmentOutputSchema,
          async () => {
            await client.newsletters.senderIdentities.delete(id);
            return { result: { ok: true, id } };
          },
        ),
    );
  });

  registerIfAllowed("shipmail_list_newsletter_assets", () => {
    server.registerTool(
      "shipmail_list_newsletter_assets",
      {
        title: "List Newsletter Assets",
        description: "List reusable newsletter images and videos with their asset IDs.",
        inputSchema: listNewsletterAssetsInputSchema,
        outputSchema: newsletterAssetsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      (args) =>
        runTool("shipmail_list_newsletter_assets", newsletterAssetsOutputSchema, async () =>
          client.newsletters.assets.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_register_newsletter_asset", () => {
    server.registerTool(
      "shipmail_register_newsletter_asset",
      {
        title: "Register Newsletter Asset",
        description:
          "Register an existing Shipmail-hosted image or video URL as a reusable newsletter asset without re-uploading bytes.",
        inputSchema: registerNewsletterAssetInputSchema,
        outputSchema: newsletterAssetOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_register_newsletter_asset", newsletterAssetOutputSchema, async () => ({
          asset: await client.newsletters.assets.registerFromUrl(
            stripIdempotencyKey(args),
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_upload_newsletter_asset_with_file", () => {
    server.registerTool(
      "shipmail_upload_newsletter_asset_with_file",
      {
        title: "Upload Newsletter Media With File",
        description:
          "Open a review card for a conversation or library image or video when the host supports MCP Apps file handoff. The component uploads only after the user presses its action.",
        inputSchema: uploadNewsletterAssetWithFileInputSchema,
        outputSchema: newsletterAssetUploaderOutputSchema,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          openWorldHint: false,
        },
        _meta: {
          ui: { resourceUri: NEWSLETTER_ASSET_UPLOADER_RESOURCE_URI },
          "openai/outputTemplate": NEWSLETTER_ASSET_UPLOADER_RESOURCE_URI,
          "openai/widgetAccessible": true,
          "openai/fileParams": ["file"],
          "openai/toolInvocation/invoking": "Opening newsletter media review",
          "openai/toolInvocation/invoked": "Newsletter media ready for review",
        },
      },
      async ({ file }) =>
        runTool(
          "shipmail_upload_newsletter_asset_with_file",
          newsletterAssetUploaderOutputSchema,
          async () => ({
            ready: true,
            filename: file.file_name ?? "Selected file",
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_prepare_newsletter_asset_upload", () => {
    server.registerTool(
      "shipmail_prepare_newsletter_asset_upload",
      {
        title: "Prepare Newsletter Asset Upload",
        description:
          "Create a five-minute direct newsletter media upload bound to the organization, filename, content type, byte size, and SHA-256 digest. PUT the unmodified bytes to upload_url with upload_headers, upload the JPEG poster when the response is for a video, then POST an empty body to complete_url. Object and completion URLs are single-use. Use it only for a local file the user named for this newsletter. Never put base64 bytes in tool arguments or show a prepared URL.",
        inputSchema: prepareNewsletterAssetUploadInputSchema,
        outputSchema: newsletterAssetUploadPreparationOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          openWorldHint: false,
        },
        _meta: {
          "openai/widgetAccessible": true,
        },
      },
      async ({ filename, content_type, size, sha256 }) =>
        runToolWithMeta(
          "shipmail_prepare_newsletter_asset_upload",
          newsletterAssetUploadPreparationOutputSchema,
          async () => {
            const prepared = await client.newsletters.assets.prepareUpload({
              filename,
              content_type,
              size,
              sha256,
            });
            const base = {
              filename: prepared.filename,
              content_type: prepared.content_type,
              size: prepared.size,
              sha256: prepared.sha256,
              upload_url: prepared.upload_url,
              upload_method: prepared.upload_method,
              upload_headers: prepared.upload_headers,
              complete_url: prepared.complete_url,
              complete_method: prepared.complete_method,
              expires_at: prepared.expires_at,
            };
            return prepared.kind === "image"
              ? {
                  structuredContent: { prepared_upload: { ...base, kind: "image" } },
                  meta: {
                    upload_url: prepared.upload_url,
                    upload_headers: prepared.upload_headers,
                    complete_url: prepared.complete_url,
                  },
                }
              : {
                  structuredContent: {
                    prepared_upload: {
                      ...base,
                      kind: "video",
                      thumbnail_upload_url: prepared.thumbnail_upload_url,
                      thumbnail_upload_method: prepared.thumbnail_upload_method,
                      thumbnail_upload_headers: prepared.thumbnail_upload_headers,
                    },
                  },
                  meta: {
                    upload_url: prepared.upload_url,
                    upload_headers: prepared.upload_headers,
                    thumbnail_upload_url: prepared.thumbnail_upload_url,
                    thumbnail_upload_headers: prepared.thumbnail_upload_headers,
                    complete_url: prepared.complete_url,
                  },
                };
          },
        ),
    );
  });

  registerIfAllowed("shipmail_get_newsletter", () => {
    server.registerTool(
      "shipmail_get_newsletter",
      {
        title: "Get Newsletter",
        description:
          "Fetch one newsletter draft or send by ID, including content, delivery counters, and lifecycle timestamps.",
        inputSchema: getByIdInputSchema,
        outputSchema: newsletterOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_newsletter", newsletterOutputSchema, async () => ({
          newsletter: await client.newsletters.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_preview_newsletter", () => {
    server.registerTool(
      "shipmail_preview_newsletter",
      {
        title: "Preview Newsletter",
        description:
          "Render a newsletter into the full email exactly as delivered: subject, HTML and text with the footer (business name, postal address, unsubscribe link) and the headers such as List-Unsubscribe and Reply-To, plus archive HTML, warnings and a counted URL breakdown. Links are not tracked. preview_as renders for sample merge values (the default) or for one subscriber a send would reach; a subscriber preview needs the audiences:read scope and fails with not found for a reader the send would skip. Pass design to preview a proposed design without saving it.",
        inputSchema: previewNewsletterInputSchema,
        outputSchema: newsletterPreviewOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      (args) =>
        runTool("shipmail_preview_newsletter", newsletterPreviewOutputSchema, async () => ({
          preview: await client.newsletters.preview(
            args.id,
            args.preview_as === undefined && args.design === undefined
              ? undefined
              : {
                  ...(args.preview_as ? { preview_as: args.preview_as } : {}),
                  ...(args.design ? { design: args.design } : {}),
                },
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_list_newsletter_recipients", () => {
    server.registerTool(
      "shipmail_list_newsletter_recipients",
      {
        title: "List Newsletter Recipients",
        description:
          "List each reader's result for a newsletter, newest first: status (pending, retrying, sending, sent, delivered, bounced, complained, failed, skipped, unsubscribed), a reason code for skips and failures (such as opted_out, suppressed, dormant or send_failed), and when it was sent, delivered, bounced, complained or unsubscribed. Filter by status or reason. Needs the audiences:read scope as well as newsletters:read.",
        inputSchema: listNewsletterRecipientsInputSchema,
        outputSchema: newsletterRecipientsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, ...params }) =>
        runTool("shipmail_list_newsletter_recipients", newsletterRecipientsOutputSchema, async () =>
          client.newsletters.recipients.list(id, params),
        ),
    );
  });

  registerIfAllowed("shipmail_get_newsletter_recipient_by_email", () => {
    server.registerTool(
      "shipmail_get_newsletter_recipient_by_email",
      {
        title: "Get Newsletter Recipient by Email",
        description:
          "Get one reader's result for a newsletter by email address: whether it was sent, delivered, bounced or skipped, and why. Not found when the address was not a recipient of that newsletter. Needs the audiences:read scope as well as newsletters:read.",
        inputSchema: getNewsletterRecipientByEmailInputSchema,
        outputSchema: newsletterRecipientOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, email }) =>
        runTool(
          "shipmail_get_newsletter_recipient_by_email",
          newsletterRecipientOutputSchema,
          async () => ({
            recipient: await client.newsletters.recipients.getByEmail(id, email),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_create_newsletter", () => {
    server.registerTool(
      "shipmail_create_newsletter",
      {
        title: "Create Newsletter",
        description:
          "Create a newsletter draft for an audience and sender identity. Shipmail renders blocks to email-safe HTML and text. Pass content_markdown to write the body in Markdown instead; it is converted to blocks. Paragraph, quote, callout, list-item, and column bodies accept text or sanitized inline HTML. styled applies Shipmail's email theme. plain preserves HTML without injected styles, width, or centering. track_engagement turns on open and click tracking for this issue; it is off by default.",
        inputSchema: createNewsletterInputSchema,
        outputSchema: newsletterOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_newsletter", newsletterOutputSchema, async () => ({
          newsletter: await client.newsletters.create(
            stripIdempotencyKey(args),
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_create_newsletter_from_changelog", () => {
    server.registerTool(
      "shipmail_create_newsletter_from_changelog",
      {
        title: "Create Newsletter From Changelog",
        description:
          "Create a newsletter draft from changelog entries, attached media, tone, and an optional final CTA. Shipmail renders entries into email-safe blocks. styled applies Shipmail's email theme. plain preserves HTML without injected styles, width, or centering.",
        inputSchema: createNewsletterFromChangelogInputSchema,
        outputSchema: newsletterOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_newsletter_from_changelog", newsletterOutputSchema, async () => ({
          newsletter: await client.newsletters.createFromChangelog(
            stripIdempotencyKey(args),
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_update_newsletter", () => {
    server.registerTool(
      "shipmail_update_newsletter",
      {
        title: "Update Newsletter",
        description:
          "Update an editable newsletter draft or future scheduled newsletter. Changing message content, presentation, or audience returns a scheduled newsletter to draft and clears scheduled_at; inspect the returned status, send a new test, and schedule again. Name, feed link, and send-window changes can keep the schedule. content_markdown replaces the body with blocks converted from Markdown. Paragraph, quote, callout, list-item, and column bodies accept text or sanitized inline HTML. body_text alone updates the plain-text override when blocks exist. Sending and sent newsletters cannot be edited. Concurrent saves return conflict (409). styled applies Shipmail's email theme. plain preserves HTML without injected styles, width, or centering. track_engagement turns open and click tracking on or off for this issue.",
        inputSchema: updateNewsletterInputSchema,
        outputSchema: newsletterOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) => {
        const { id, ...rest } = stripIdempotencyKey(args);
        return runTool("shipmail_update_newsletter", newsletterOutputSchema, async () => ({
          newsletter: await client.newsletters.update(
            id,
            {
              ...(rest.audience_id !== undefined ? { audience_id: rest.audience_id } : {}),
              ...(rest.sender_identity_id !== undefined
                ? { sender_identity_id: rest.sender_identity_id }
                : {}),
              ...(rest.name !== undefined ? { name: rest.name } : {}),
              ...(rest.subject !== undefined ? { subject: rest.subject } : {}),
              ...(rest.preview_text !== undefined ? { preview_text: rest.preview_text } : {}),
              ...(rest.body_html !== undefined ? { body_html: rest.body_html } : {}),
              ...(rest.body_text !== undefined ? { body_text: rest.body_text } : {}),
              ...(rest.blocks !== undefined ? { blocks: rest.blocks } : {}),
              ...(rest.content_markdown !== undefined
                ? { content_markdown: rest.content_markdown }
                : {}),
              ...(rest.send_window_hours !== undefined
                ? { send_window_hours: rest.send_window_hours }
                : {}),
              ...(rest.archive_visibility !== undefined
                ? { archive_visibility: rest.archive_visibility }
                : {}),
              ...(rest.publish_target !== undefined ? { publish_target: rest.publish_target } : {}),
              ...(rest.view_in_browser !== undefined
                ? { view_in_browser: rest.view_in_browser }
                : {}),
              ...(rest.feed_entry_url !== undefined ? { feed_entry_url: rest.feed_entry_url } : {}),
              ...(rest.styling_mode !== undefined ? { styling_mode: rest.styling_mode } : {}),
              ...(rest.track_engagement !== undefined
                ? { track_engagement: rest.track_engagement }
                : {}),
              ...(rest.add_utm_tags !== undefined ? { add_utm_tags: rest.add_utm_tags } : {}),
              ...(rest.subject_b !== undefined ? { subject_b: rest.subject_b } : {}),
              ...(rest.subject_test_percent !== undefined
                ? { subject_test_percent: rest.subject_test_percent }
                : {}),
              ...(rest.subject_test_hours !== undefined
                ? { subject_test_hours: rest.subject_test_hours }
                : {}),
            },
            mutationOptions(args),
          ),
        }));
      },
    );
  });

  registerIfAllowed("shipmail_run_newsletter_preflight", () => {
    server.registerTool(
      "shipmail_run_newsletter_preflight",
      {
        title: "Run Newsletter Preflight",
        description:
          "Run preflight checks for one newsletter. Run it before a test send or a schedule.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: newsletterPreflightOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_run_newsletter_preflight", newsletterPreflightOutputSchema, async () => ({
          preflight: await client.newsletters.preflight(args.id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_send_newsletter_test", () => {
    server.registerTool(
      "shipmail_send_newsletter_test",
      {
        title: "Send Newsletter Test",
        description: "Send a newsletter test email to one recipient.",
        inputSchema: sendNewsletterTestInputSchema,
        outputSchema: newsletterTestSendOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_send_newsletter_test", newsletterTestSendOutputSchema, async () => ({
          test_send: await client.newsletters.sendTest(
            args.id,
            { recipient_email: args.recipient_email },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_schedule_newsletter", () => {
    server.registerTool(
      "shipmail_schedule_newsletter",
      {
        title: "Schedule Newsletter",
        description: "Schedule a newsletter for delivery to its audience.",
        inputSchema: scheduleNewsletterInputSchema,
        outputSchema: newsletterOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_schedule_newsletter", newsletterOutputSchema, async () => ({
          newsletter: await client.newsletters.schedule(
            args.id,
            {
              scheduled_at: args.scheduled_at,
              ...(args.limit !== undefined && args.limit !== null ? { limit: args.limit } : {}),
            },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_send_newsletter_to_more", () => {
    server.registerTool(
      "shipmail_send_newsletter_to_more",
      {
        title: "Send Newsletter To More Subscribers",
        description:
          "Send a newsletter that was scheduled with a limit to the next most engaged subscribers it held, or to all of them. Nobody gets the newsletter twice. held_count on the newsletter says how many are waiting.",
        inputSchema: sendNewsletterToMoreInputSchema,
        outputSchema: newsletterOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: false,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_send_newsletter_to_more", newsletterOutputSchema, async () => ({
          newsletter: await client.newsletters.sendToMore(
            args.id,
            args.count !== undefined && args.count !== null ? { count: args.count } : {},
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_cancel_newsletter", () => {
    server.registerTool(
      "shipmail_cancel_newsletter",
      {
        title: "Cancel Newsletter",
        description:
          "Cancel a scheduled, paused, or sending newsletter. Already sent messages cannot be recalled.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: newsletterOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_cancel_newsletter", newsletterOutputSchema, async () => ({
          newsletter: await client.newsletters.cancel(args.id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_resume_newsletter", () => {
    server.registerTool(
      "shipmail_resume_newsletter",
      {
        title: "Resume Newsletter",
        description: "Resume a paused newsletter delivery.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: newsletterOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_resume_newsletter", newsletterOutputSchema, async () => ({
          newsletter: await client.newsletters.resume(args.id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_list_audiences", () => {
    server.registerTool(
      "shipmail_list_audiences",
      {
        title: "List Audiences",
        description:
          "List newsletter audiences in the authenticated Shipmail organization, with member and subscribed counts.",
        inputSchema: listAudiencesInputSchema,
        outputSchema: audiencesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_audiences", audiencesOutputSchema, async () =>
          client.audiences.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_audience", () => {
    server.registerTool(
      "shipmail_get_audience",
      {
        title: "Get Audience",
        description: "Fetch one newsletter audience, including member and subscribed counts.",
        inputSchema: getByIdInputSchema,
        outputSchema: audienceOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_audience", audienceOutputSchema, async () => ({
          audience: await client.audiences.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_get_audience_design", () => {
    server.registerTool(
      "shipmail_get_audience_design",
      {
        title: "Get Audience Design",
        description: "Get an audience's draft design, published design and published version ID.",
        inputSchema: getByIdInputSchema,
        outputSchema: audienceDesignOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ id }) =>
        runTool("shipmail_get_audience_design", audienceDesignOutputSchema, async () => ({
          design: await client.audiences.getDesign(id),
        })),
    );
  });

  registerIfAllowed("shipmail_update_audience_design", () => {
    server.registerTool(
      "shipmail_update_audience_design",
      {
        title: "Update Audience Design Draft",
        description: "Replace an audience's entire draft design. The draft stays unpublished.",
        inputSchema: updateAudienceDesignInputSchema,
        outputSchema: audienceDesignOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      ({ id, design }) =>
        runTool("shipmail_update_audience_design", audienceDesignOutputSchema, async () => ({
          design: await client.audiences.updateDesign(id, design),
        })),
    );
  });

  registerIfAllowed("shipmail_publish_audience_design", () => {
    server.registerTool(
      "shipmail_publish_audience_design",
      {
        title: "Publish Audience Design",
        description:
          "Publish an audience's saved design after asking the user to approve the previewed design. Pass that exact design as expected_draft. If the saved draft changed, the tool returns a conflict. Publishing restyles styled draft issues and updates the website design. Sent and scheduled issues keep their designs.",
        inputSchema: publishAudienceDesignInputSchema,
        outputSchema: audienceDesignOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: true,
        },
      },
      ({ id, expected_draft }) =>
        runTool("shipmail_publish_audience_design", audienceDesignOutputSchema, async () => ({
          design: await client.audiences.publishDesign(id, expected_draft),
        })),
    );
  });

  registerIfAllowed("shipmail_create_audience", () => {
    server.registerTool(
      "shipmail_create_audience",
      {
        title: "Create Audience",
        description:
          "Create a newsletter audience. consent_source is a required attestation of where and how these people opted in.",
        inputSchema: createAudienceInputSchema,
        outputSchema: audienceOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_audience", audienceOutputSchema, async () => ({
          audience: await client.audiences.create(stripIdempotencyKey(args), mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_update_audience", () => {
    server.registerTool(
      "shipmail_update_audience",
      {
        title: "Update Audience",
        description:
          "Update a newsletter audience: its name, description, what new issues created in the dashboard start with (View in browser link, open and click tracking, Publish to, UTM tags, feed title link), list cleanup settings (including whether a cold subscriber first gets the last-chance email), or the wording of its confirmation and last-chance emails. Show the user any new email wording before saving it.",
        inputSchema: updateAudienceInputSchema,
        outputSchema: audienceOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) => {
        const { id, ...rest } = stripIdempotencyKey(args);
        return runTool("shipmail_update_audience", audienceOutputSchema, async () => ({
          audience: await client.audiences.update(id, rest, mutationOptions(args)),
        }));
      },
    );
  });

  registerIfAllowed("shipmail_delete_audience", () => {
    server.registerTool(
      "shipmail_delete_audience",
      {
        title: "Delete Audience",
        description:
          "Delete a newsletter audience. Destructive: cascades all its subscribers. Newsletters keep their history.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_delete_audience", acknowledgmentOutputSchema, async () => {
          await client.audiences.delete(args.id, mutationOptions(args));
          return { result: { ok: true, id: args.id } };
        }),
    );
  });

  registerIfAllowed("shipmail_get_audience_feed", () => {
    server.registerTool(
      "shipmail_get_audience_feed",
      {
        title: "Get Audience Feed",
        description:
          "Fetch an audience's Atom feed settings and current URL. Anyone with the URL can read the feed.",
        inputSchema: audienceFeedInputSchema,
        outputSchema: audienceFeedOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ audience_id }) =>
        runTool("shipmail_get_audience_feed", audienceFeedOutputSchema, async () => ({
          feed: await client.audiences.feeds.get(audience_id),
        })),
    );
  });

  registerIfAllowed("shipmail_update_audience_feed", () => {
    server.registerTool(
      "shipmail_update_audience_feed",
      {
        title: "Update Audience Feed",
        description:
          "Enable or disable an audience's Atom feed, update its public metadata and canonical URL, or set its 10 to 100 entry limit.",
        inputSchema: updateAudienceFeedInputSchema,
        outputSchema: audienceFeedOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) => {
        const { audience_id, ...rest } = stripIdempotencyKey(args);
        return runTool("shipmail_update_audience_feed", audienceFeedOutputSchema, async () => ({
          feed: await client.audiences.feeds.update(audience_id, rest, mutationOptions(args)),
        }));
      },
    );
  });

  registerIfAllowed("shipmail_rotate_audience_feed", () => {
    server.registerTool(
      "shipmail_rotate_audience_feed",
      {
        title: "Rotate Audience Feed URL",
        description:
          "Generate a replacement feed URL. The current URL redirects to it until the next rotation, which permanently breaks the oldest URL.",
        inputSchema: audienceFeedMutationInputSchema,
        outputSchema: audienceFeedOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_rotate_audience_feed", audienceFeedOutputSchema, async () => ({
          feed: await client.audiences.feeds.rotate(args.audience_id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_revoke_audience_feed", () => {
    server.registerTool(
      "shipmail_revoke_audience_feed",
      {
        title: "Revoke Audience Feed URLs",
        description:
          "Immediately disable the current and every previous feed URL, then return a replacement. Existing readers must subscribe again.",
        inputSchema: audienceFeedMutationInputSchema,
        outputSchema: audienceFeedOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_revoke_audience_feed", audienceFeedOutputSchema, async () => ({
          feed: await client.audiences.feeds.revoke(args.audience_id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_list_audience_segments", () => {
    server.registerTool(
      "shipmail_list_audience_segments",
      {
        title: "List Audience Segments",
        description:
          "List an audience's saved segments with their rules and how many subscribed members each matches now. A segment's id is what segment_id takes in a block's visibility: show the block only to readers in it, or to everyone except them.",
        inputSchema: listSegmentsInputSchema,
        outputSchema: segmentsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ audience_id }) =>
        runTool("shipmail_list_audience_segments", segmentsOutputSchema, async () => ({
          data: (await client.audiences.segments.list(audience_id)).data,
        })),
    );
  });

  registerIfAllowed("shipmail_get_audience_segment", () => {
    server.registerTool(
      "shipmail_get_audience_segment",
      {
        title: "Get Audience Segment",
        description:
          "Fetch one saved segment of an audience with its rules and how many subscribed members it matches now.",
        inputSchema: getSegmentInputSchema,
        outputSchema: segmentOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ audience_id, segment_id }) =>
        runTool("shipmail_get_audience_segment", segmentOutputSchema, async () => ({
          segment: await client.audiences.segments.get(audience_id, segment_id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_audience_segment", () => {
    server.registerTool(
      "shipmail_create_audience_segment",
      {
        title: "Create Audience Segment",
        description:
          "Save a segment of an audience: a name unique in the audience and 1 to 10 rules on merge fields, join date, engagement tier, last sign of life or issues received, matched all or any. Sends nothing. Use the returned id as segment_id in a block's visibility.",
        inputSchema: createSegmentInputSchema,
        outputSchema: segmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) => {
        const { audience_id, ...rest } = stripIdempotencyKey(args);
        return runTool("shipmail_create_audience_segment", segmentOutputSchema, async () => ({
          segment: await client.audiences.segments.create(audience_id, rest, mutationOptions(args)),
        }));
      },
    );
  });

  registerIfAllowed("shipmail_update_audience_segment", () => {
    server.registerTool(
      "shipmail_update_audience_segment",
      {
        title: "Update Audience Segment",
        description:
          "Rename a segment, replace its rules, or both. A newsletter not yet scheduled uses the new rules; a scheduled one keeps the readers fixed when it was scheduled.",
        inputSchema: updateSegmentInputSchema,
        outputSchema: segmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) => {
        const { audience_id, segment_id, ...rest } = stripIdempotencyKey(args);
        return runTool("shipmail_update_audience_segment", segmentOutputSchema, async () => ({
          segment: await client.audiences.segments.update(
            audience_id,
            segment_id,
            rest,
            mutationOptions(args),
          ),
        }));
      },
    );
  });

  registerIfAllowed("shipmail_delete_audience_segment", () => {
    server.registerTool(
      "shipmail_delete_audience_segment",
      {
        title: "Delete Audience Segment",
        description:
          "Delete a saved segment. Refused with a 409 conflict while any newsletter of the audience sends to it, which only the dashboard can set. A block limited to it does not stop the delete, but a draft with such a block then fails preflight until the block is changed.",
        inputSchema: deleteSegmentInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_delete_audience_segment", acknowledgmentOutputSchema, async () => {
          await client.audiences.segments.delete(
            args.audience_id,
            args.segment_id,
            mutationOptions(args),
          );
          return { result: { ok: true, id: args.segment_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_newsletter_flows", () => {
    server.registerTool(
      "shipmail_list_newsletter_flows",
      {
        title: "List Newsletter Flows",
        description: "List the newsletter flows visible to this key. You can filter by audience.",
        inputSchema: listNewsletterFlowsInputSchema,
        outputSchema: newsletterFlowListOutputSchema,
      },
      async (args) =>
        runTool("shipmail_list_newsletter_flows", newsletterFlowListOutputSchema, async () => {
          return client.newsletterFlows.list(args);
        }),
    );
  });

  registerIfAllowed("shipmail_create_newsletter_flow", () => {
    server.registerTool(
      "shipmail_create_newsletter_flow",
      {
        title: "Create Newsletter Flow",
        description:
          "Create an off flow and its initial draft. Templates with emails need a configured newsletter sender.",
        inputSchema: createNewsletterFlowInputSchema,
        outputSchema: newsletterFlowDetailSchema,
      },
      async (args) =>
        runTool("shipmail_create_newsletter_flow", newsletterFlowDetailSchema, async () => {
          return client.newsletterFlows.create(stripIdempotencyKey(args), mutationOptions(args));
        }),
    );
  });

  registerIfAllowed("shipmail_get_newsletter_flow", () => {
    server.registerTool(
      "shipmail_get_newsletter_flow",
      {
        title: "Get Newsletter Flow",
        description:
          "Get the flow, the published version, the draft revision and the email update timestamps.",
        inputSchema: newsletterFlowByIdInputSchema,
        outputSchema: newsletterFlowDetailSchema,
      },
      async (args) =>
        runTool("shipmail_get_newsletter_flow", newsletterFlowDetailSchema, async () => {
          return client.newsletterFlows.get(args.id);
        }),
    );
  });

  registerIfAllowed("shipmail_update_newsletter_flow", () => {
    server.registerTool(
      "shipmail_update_newsletter_flow",
      {
        title: "Update Newsletter Flow",
        description: "Rename the flow or turn it on or off. Turning it on can send emails.",
        inputSchema: updateNewsletterFlowInputSchema,
        outputSchema: newsletterFlowSchema,
      },
      async (args) =>
        runTool("shipmail_update_newsletter_flow", newsletterFlowSchema, async () => {
          const { id, ...body } = stripIdempotencyKey(args);
          return client.newsletterFlows.update(id, body, mutationOptions(args));
        }),
    );
  });

  registerIfAllowed("shipmail_delete_newsletter_flow", () => {
    server.registerTool(
      "shipmail_delete_newsletter_flow",
      {
        title: "Delete Newsletter Flow",
        description: "Delete a flow and stop its active runs.",
        inputSchema: newsletterFlowByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
      },
      async (args) =>
        runTool("shipmail_delete_newsletter_flow", acknowledgmentOutputSchema, async () => {
          await client.newsletterFlows.delete(args.id);
          return { result: { ok: true, id: args.id } };
        }),
    );
  });

  registerIfAllowed("shipmail_save_newsletter_flow_draft", () => {
    server.registerTool(
      "shipmail_save_newsletter_flow_draft",
      {
        title: "Save Newsletter Flow Draft",
        description:
          "Replace the complete draft graph at this revision. Reload the flow if the server returns draft_changed.",
        inputSchema: saveNewsletterFlowDraftInputSchema,
        outputSchema: newsletterFlowVersionSchema,
      },
      async (args) =>
        runTool("shipmail_save_newsletter_flow_draft", newsletterFlowVersionSchema, async () => {
          const { id, ...body } = stripIdempotencyKey(args);
          return client.newsletterFlows.saveDraft(id, body, mutationOptions(args));
        }),
    );
  });

  registerIfAllowed("shipmail_publish_newsletter_flow", () => {
    server.registerTool(
      "shipmail_publish_newsletter_flow",
      {
        title: "Publish Newsletter Flow",
        description:
          "Publish a draft revision with the email update timestamps from Get Newsletter Flow. Active runs keep their version unless move_runs is true and their path matches. Wait for legacy reader conversion before using move_runs.",
        inputSchema: publishNewsletterFlowInputSchema,
        outputSchema: publishNewsletterFlowOutputSchema,
      },
      async (args) =>
        runTool("shipmail_publish_newsletter_flow", publishNewsletterFlowOutputSchema, async () => {
          const { id, ...body } = stripIdempotencyKey(args);
          return client.newsletterFlows.publish(id, body, mutationOptions(args));
        }),
    );
  });

  registerIfAllowed("shipmail_resume_newsletter_flow", () => {
    server.registerTool(
      "shipmail_resume_newsletter_flow",
      {
        title: "Resume Newsletter Flow",
        description: "Clear the health pause so runs can continue when the flow is on.",
        inputSchema: newsletterFlowMutationInputSchema,
        outputSchema: newsletterFlowSchema,
      },
      async (args) =>
        runTool("shipmail_resume_newsletter_flow", newsletterFlowSchema, async () => {
          return client.newsletterFlows.resume(args.id, mutationOptions(args));
        }),
    );
  });

  registerIfAllowed("shipmail_create_newsletter_flow_email", () => {
    server.registerTool(
      "shipmail_create_newsletter_flow_email",
      {
        title: "Create Newsletter Flow Email",
        description:
          "Create an email for this flow. Use its newsletter_id in an email step and its updated_at at publish time.",
        inputSchema: createNewsletterFlowEmailInputSchema,
        outputSchema: newsletterFlowEmailSchema,
      },
      async (args) =>
        runTool("shipmail_create_newsletter_flow_email", newsletterFlowEmailSchema, async () => {
          const { id, ...body } = stripIdempotencyKey(args);
          return client.newsletterFlows.createEmail(id, body, mutationOptions(args));
        }),
    );
  });

  registerIfAllowed("shipmail_update_newsletter_flow_email", () => {
    server.registerTool(
      "shipmail_update_newsletter_flow_email",
      {
        title: "Update Newsletter Flow Email",
        description:
          "Edit a flow email, including one used by a running flow. Use the returned updated_at at publish time.",
        inputSchema: updateNewsletterFlowEmailInputSchema,
        outputSchema: newsletterFlowEmailSchema,
      },
      async (args) =>
        runTool("shipmail_update_newsletter_flow_email", newsletterFlowEmailSchema, async () => {
          const { id, newsletter_id, ...body } = stripIdempotencyKey(args);
          return client.newsletterFlows.updateEmail(id, newsletter_id, body, mutationOptions(args));
        }),
    );
  });

  registerIfAllowed("shipmail_get_newsletter_flow_stats", () => {
    server.registerTool(
      "shipmail_get_newsletter_flow_stats",
      {
        title: "Get Newsletter Flow Stats",
        description:
          "Get step event counts for one published version and active run counts across all versions.",
        inputSchema: getNewsletterFlowStatsInputSchema,
        outputSchema: newsletterFlowStatsSchema,
      },
      async (args) =>
        runTool("shipmail_get_newsletter_flow_stats", newsletterFlowStatsSchema, async () => {
          return client.newsletterFlows.stats(args.id, { version_id: args.version_id });
        }),
    );
  });

  registerIfAllowed("shipmail_list_newsletter_flow_runs", () => {
    server.registerTool(
      "shipmail_list_newsletter_flow_runs",
      {
        title: "List Newsletter Flow Runs",
        description: "List runs for a flow. You can filter by state and subscriber.",
        inputSchema: listNewsletterFlowRunsInputSchema,
        outputSchema: newsletterFlowRunListOutputSchema,
      },
      async (args) =>
        runTool(
          "shipmail_list_newsletter_flow_runs",
          newsletterFlowRunListOutputSchema,
          async () => {
            return client.newsletterFlows.listRuns(args.id, {
              state: args.state,
              subscriber_id: args.subscriber_id,
              limit: args.limit,
            });
          },
        ),
    );
  });

  registerIfAllowed("shipmail_start_newsletter_flow_runs", () => {
    server.registerTool(
      "shipmail_start_newsletter_flow_runs",
      {
        title: "Start Newsletter Flow Runs",
        description:
          "Start runs for up to 100 subscribers on a published flow that is on. Returns one result per input subscriber.",
        inputSchema: startNewsletterFlowRunsInputSchema,
        outputSchema: startNewsletterFlowRunsOutputSchema,
      },
      async (args) =>
        runTool(
          "shipmail_start_newsletter_flow_runs",
          startNewsletterFlowRunsOutputSchema,
          async () => {
            const { id, ...body } = stripIdempotencyKey(args);
            return client.newsletterFlows.startRuns(id, body, mutationOptions(args));
          },
        ),
    );
  });

  registerIfAllowed("shipmail_stop_newsletter_flow_run", () => {
    server.registerTool(
      "shipmail_stop_newsletter_flow_run",
      {
        title: "Stop Newsletter Flow Run",
        description: "Stop one run. The recipient must be visible to the API key.",
        inputSchema: stopNewsletterFlowRunInputSchema,
        outputSchema: acknowledgmentOutputSchema,
      },
      async (args) =>
        runTool("shipmail_stop_newsletter_flow_run", acknowledgmentOutputSchema, async () => {
          await client.newsletterFlows.stopRun(args.id, args.run_id);
          return { result: { ok: true, id: args.run_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_get_welcome_sequence", () => {
    server.registerTool(
      "shipmail_get_welcome_sequence",
      {
        title: "Get Welcome Sequence",
        description:
          "Fetch an audience's welcome sequence: whether it runs or paused, its emails in order with their waits and send counts, and how many readers are in it.",
        inputSchema: getWelcomeSequenceInputSchema,
        outputSchema: welcomeSequenceOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ audience_id }) =>
        runTool("shipmail_get_welcome_sequence", welcomeSequenceOutputSchema, async () => ({
          welcome_sequence: await client.audiences.welcomeSequence.get(audience_id),
        })),
    );
  });

  registerIfAllowed("shipmail_update_welcome_sequence", () => {
    server.registerTool(
      "shipmail_update_welcome_sequence",
      {
        title: "Turn Welcome Sequence On Or Off",
        description:
          "Turn an audience's welcome sequence on or off. While it is on, every reader who subscribes through a signup form or the API (or confirms, with double opt-in) gets its emails, at most 100 per audience in any ten minutes. Turning it on also resumes a sequence paused on bounces or complaints.",
        inputSchema: updateWelcomeSequenceInputSchema,
        outputSchema: welcomeSequenceOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool("shipmail_update_welcome_sequence", welcomeSequenceOutputSchema, async () => ({
          welcome_sequence: await client.audiences.welcomeSequence.update(
            args.audience_id,
            { enabled: args.enabled },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_create_welcome_step", () => {
    server.registerTool(
      "shipmail_create_welcome_step",
      {
        title: "Add Welcome Email (Deprecated)",
        description:
          "Deprecated. Edit converted sequences with the newsletter flow tools. Add an email to the end of an audience's welcome sequence, written as blocks or content_markdown. wait_minutes counts from the previous email, or from the subscribe for the first one. condition clicked or not_clicked sends it only to readers who did or did not click a link in an earlier welcome email; a not_clicked email right after a clicked one goes to exactly the readers that one left out. When the sequence is on, readers in it get this email.",
        inputSchema: createWelcomeStepInputSchema,
        outputSchema: welcomeStepOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) => {
        const { audience_id, ...rest } = stripIdempotencyKey(args);
        return runTool("shipmail_create_welcome_step", welcomeStepOutputSchema, async () => ({
          welcome_step: await client.audiences.welcomeSequence.createStep(
            audience_id,
            rest,
            mutationOptions(args),
          ),
        }));
      },
    );
  });

  registerIfAllowed("shipmail_update_welcome_step", () => {
    server.registerTool(
      "shipmail_update_welcome_step",
      {
        title: "Update Welcome Email (Deprecated)",
        description:
          "Deprecated. Edit converted sequences with the newsletter flow tools. Change a welcome email's subject, body (blocks or content_markdown), sender, tracking, wait or click condition. Readers already past it are not affected.",
        inputSchema: updateWelcomeStepInputSchema,
        outputSchema: welcomeStepOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async (args) => {
        const { audience_id, step_id, ...rest } = stripIdempotencyKey(args);
        return runTool("shipmail_update_welcome_step", welcomeStepOutputSchema, async () => ({
          welcome_step: await client.audiences.welcomeSequence.updateStep(
            audience_id,
            step_id,
            rest,
            mutationOptions(args),
          ),
        }));
      },
    );
  });

  registerIfAllowed("shipmail_delete_welcome_step", () => {
    server.registerTool(
      "shipmail_delete_welcome_step",
      {
        title: "Remove Welcome Email (Deprecated)",
        description:
          "Deprecated. Edit converted sequences with the newsletter flow tools. Remove an email from a welcome sequence. Readers waiting for it go on to the next email. A running sequence keeps at least one email.",
        inputSchema: deleteWelcomeStepInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_delete_welcome_step", acknowledgmentOutputSchema, async () => {
          await client.audiences.welcomeSequence.deleteStep(
            args.audience_id,
            args.step_id,
            mutationOptions(args),
          );
          return { result: { ok: true, id: args.step_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_subscribers", () => {
    server.registerTool(
      "shipmail_list_subscribers",
      {
        title: "List Subscribers",
        description:
          "List subscribers in a newsletter audience. Filter by status or an exact email address.",
        inputSchema: listSubscribersInputSchema,
        outputSchema: subscribersOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ audience_id, ...query }) =>
        runTool("shipmail_list_subscribers", subscribersOutputSchema, async () =>
          client.audiences.subscribers.list(audience_id, query),
        ),
    );
  });

  registerIfAllowed("shipmail_get_subscriber", () => {
    server.registerTool(
      "shipmail_get_subscriber",
      {
        title: "Get Subscriber",
        description: "Fetch one subscriber in an audience by its subscriber ID.",
        inputSchema: getSubscriberInputSchema,
        outputSchema: subscriberOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ audience_id, subscriber_id }) =>
        runTool("shipmail_get_subscriber", subscriberOutputSchema, async () => ({
          subscriber: await client.audiences.subscribers.get(audience_id, subscriber_id),
        })),
    );
  });

  registerIfAllowed("shipmail_get_subscriber_by_email", () => {
    server.registerTool(
      "shipmail_get_subscriber_by_email",
      {
        title: "Get Subscriber by Email",
        description: "Look up a subscriber in an audience by email address.",
        inputSchema: getSubscriberByEmailInputSchema,
        outputSchema: subscriberOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ audience_id, email }) =>
        runTool("shipmail_get_subscriber_by_email", subscriberOutputSchema, async () => ({
          subscriber: await client.audiences.subscribers.getByEmail(audience_id, email),
        })),
    );
  });

  registerIfAllowed("shipmail_add_subscriber", () => {
    server.registerTool(
      "shipmail_add_subscriber",
      {
        title: "Add Subscriber",
        description:
          "Add one subscriber to an audience (single opt-in). Returns a per-row outcome (created, updated, or a skip reason); it never throws for a suppressed or invalid address.",
        inputSchema: addSubscriberInputSchema,
        outputSchema: subscriberResultOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) => {
        const { audience_id, ...rest } = stripIdempotencyKey(args);
        return runTool("shipmail_add_subscriber", subscriberResultOutputSchema, async () =>
          client.audiences.subscribers.add(audience_id, rest, mutationOptions(args)),
        );
      },
    );
  });

  registerIfAllowed("shipmail_add_subscribers_batch", () => {
    server.registerTool(
      "shipmail_add_subscribers_batch",
      {
        title: "Add Subscribers (batch)",
        description:
          "Add up to 1000 subscribers to an audience in one call (single opt-in). Returns a per-row outcome for each address; skipped_invalid rows carry a reason code, and a typo carries the corrected address in suggestion. Before importing a list, call this with dry_run: true first: it returns each row's outcome without adding anyone, so you can fix or drop bad rows. A dry run does not check the subscriber cap or the monthly add quota, and dry runs are limited to 10,000 addresses a day per organization.",
        inputSchema: addSubscribersBatchInputSchema,
        outputSchema: subscribersBatchOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_add_subscribers_batch", subscribersBatchOutputSchema, async () =>
          client.audiences.subscribers.addBatch(
            args.audience_id,
            {
              subscribers: args.subscribers,
              ...(args.dry_run === undefined ? {} : { dry_run: args.dry_run }),
            },
            mutationOptions(args),
          ),
        ),
    );
  });

  registerIfAllowed("shipmail_update_subscriber", () => {
    server.registerTool(
      "shipmail_update_subscriber",
      {
        title: "Update Subscriber",
        description: "Update a subscriber's display name or merge fields.",
        inputSchema: updateSubscriberInputSchema,
        outputSchema: subscriberOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) => {
        const { audience_id, subscriber_id, ...rest } = stripIdempotencyKey(args);
        return runTool("shipmail_update_subscriber", subscriberOutputSchema, async () => ({
          subscriber: await client.audiences.subscribers.update(
            audience_id,
            subscriber_id,
            rest,
            mutationOptions(args),
          ),
        }));
      },
    );
  });

  registerIfAllowed("shipmail_unsubscribe_subscriber", () => {
    server.registerTool(
      "shipmail_unsubscribe_subscriber",
      {
        title: "Unsubscribe Subscriber",
        description:
          "Unsubscribe a subscriber. By default writes an organization-wide opt-out so no newsletter of the organization reaches them. With scope audience, they leave this audience only and the organization's other audiences still reach them.",
        inputSchema: unsubscribeSubscriberInputSchema,
        outputSchema: subscriberOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_unsubscribe_subscriber", subscriberOutputSchema, async () => ({
          subscriber: await client.audiences.subscribers.unsubscribe(
            args.audience_id,
            args.subscriber_id,
            args.scope ? { scope: args.scope } : undefined,
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_resubscribe_subscriber", () => {
    server.registerTool(
      "shipmail_resubscribe_subscriber",
      {
        title: "Resubscribe Subscriber",
        description:
          "Resubscribe a subscriber after renewed opt-in. Removes their unsubscribe from this audience and marks them active again. The consent covers this audience only: an organization-wide newsletter opt-out is lifted, and the subscriber becomes unsubscribed in each other audience where they were still subscribed or dormant.",
        inputSchema: resubscribeSubscriberInputSchema,
        outputSchema: subscriberOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) => {
        const { audience_id, subscriber_id, consent_source } = stripIdempotencyKey(args);
        return runTool("shipmail_resubscribe_subscriber", subscriberOutputSchema, async () => ({
          subscriber: await client.audiences.subscribers.resubscribe(
            audience_id,
            subscriber_id,
            { consent_source },
            mutationOptions(args),
          ),
        }));
      },
    );
  });

  registerIfAllowed("shipmail_resend_subscriber_confirmation", () => {
    server.registerTool(
      "shipmail_resend_subscriber_confirmation",
      {
        title: "Resend Subscriber Confirmation",
        description:
          "Send the double opt-in confirmation email again to pending subscribers of an audience. Each call emails real subscribers. Without subscriber_ids it emails every eligible pending subscriber, at most 500 per call; remaining says how many are left. A subscriber is emailed only when they signed up at most 30 days ago, had fewer than 3 resends, and got no confirmation email in the last 24 hours. Each email carries a new link valid 7 days, and the old link stops working.",
        inputSchema: resendSubscriberConfirmationInputSchema,
        outputSchema: confirmationResendOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: false,
          openWorldHint: true,
        },
      },
      async (args) =>
        runTool(
          "shipmail_resend_subscriber_confirmation",
          confirmationResendOutputSchema,
          async () => ({
            result: await client.audiences.subscribers.resendConfirmation(
              args.audience_id,
              args.subscriber_ids !== undefined ? { subscriber_ids: args.subscriber_ids } : {},
              mutationOptions(args),
            ),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_remove_subscriber", () => {
    server.registerTool(
      "shipmail_remove_subscriber",
      {
        title: "Remove Subscriber",
        description:
          "Permanently delete a subscriber row from an audience. This hard-deletes the row and does not preserve opt-out history.",
        inputSchema: subscriberActionInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_remove_subscriber", acknowledgmentOutputSchema, async () => {
          await client.audiences.subscribers.remove(
            args.audience_id,
            args.subscriber_id,
            mutationOptions(args),
          );
          return { result: { ok: true, id: args.subscriber_id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_calendar_events", () => {
    server.registerTool(
      "shipmail_list_calendar_events",
      {
        title: "List Calendar Events",
        description:
          "List calendar events in a time range for one mailbox. q searches title, description, location and attendees. expand=true returns recurring events as individual instances; with q, every occurrence of a matching series is returned.",
        inputSchema: listCalendarEventsInputSchema,
        outputSchema: calendarEventsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_calendar_events", calendarEventsOutputSchema, async () =>
          client.calendar.events.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_calendar_event", () => {
    server.registerTool(
      "shipmail_get_calendar_event",
      {
        title: "Get Calendar Event",
        description: "Fetch one calendar event by ID for a mailbox.",
        inputSchema: getCalendarEventInputSchema,
        outputSchema: calendarEventOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_get_calendar_event", calendarEventOutputSchema, async () => ({
          event: await client.calendar.events.get(args.id, { mailbox: args.mailbox }),
        })),
    );
  });

  registerIfAllowed("shipmail_create_calendar_event", () => {
    server.registerTool(
      "shipmail_create_calendar_event",
      {
        title: "Create Calendar Event",
        description:
          "Create a calendar event on a mailbox's calendar. start is a local date-time; its zone is given by timezone. A repeating event cannot last longer than the time until its next occurrence; end a series with recurrence.until or recurrence.count, not with duration. Reuse operation_key only when retrying the exact same payload.",
        inputSchema: createCalendarEventInputSchema,
        outputSchema: calendarEventMutationOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_calendar_event", calendarEventMutationOutputSchema, async () => ({
          event: await client.calendar.events.create(
            stripIdempotencyKey(args),
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_update_calendar_event", () => {
    server.registerTool(
      "shipmail_update_calendar_event",
      {
        title: "Update Calendar Event",
        description:
          "Update a whole calendar event. An occurrence id from an expanded list is refused; use the series id from a list without expand. Omitted fields are unchanged; send null to clear description, timezone, location, video_url, recurrence, or reminders. A repeating event cannot last longer than the time until its next occurrence. Use expected_revision from a prior read and reuse operation_key only for an exact-payload retry.",
        inputSchema: updateCalendarEventInputSchema,
        outputSchema: calendarEventMutationOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_calendar_event", calendarEventMutationOutputSchema, async () => {
          const { id, idempotency_key: _key, ...params } = args;
          return { event: await client.calendar.events.update(id, params, mutationOptions(args)) };
        }),
    );
  });

  registerIfAllowed("shipmail_delete_calendar_event", () => {
    server.registerTool(
      "shipmail_delete_calendar_event",
      {
        title: "Delete Calendar Event",
        description:
          "Delete a whole calendar event by ID for a mailbox. An occurrence id from an expanded list is refused; use the series id from a list without expand.",
        inputSchema: deleteCalendarEventInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_delete_calendar_event", acknowledgmentOutputSchema, async () => {
          await client.calendar.events.delete(args.id, { mailbox: args.mailbox });
          return { result: { ok: true, id: args.id } };
        }),
    );
  });

  registerIfAllowed("shipmail_get_calendar_availability", () => {
    server.registerTool(
      "shipmail_get_calendar_availability",
      {
        title: "Get Calendar Availability",
        description:
          "Compute open meeting slots for one mailbox from its own calendar. Single-mailbox only; not a cross-user free/busy lookup.",
        inputSchema: calendarAvailabilityInputSchema,
        outputSchema: calendarAvailabilityOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool(
          "shipmail_get_calendar_availability",
          calendarAvailabilityOutputSchema,
          async () => ({
            availability: await client.calendar.availability(args),
          }),
        ),
    );
  });

  registerIfAllowed("shipmail_list_automations", () => {
    server.registerTool(
      "shipmail_list_automations",
      {
        title: "List Automations",
        description: "List assistant automations visible to this API key's mailbox constraints.",
        outputSchema: automationsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async () =>
        runTool("shipmail_list_automations", automationsOutputSchema, () =>
          client.automations.list(),
        ),
    );
  });

  registerIfAllowed("shipmail_get_automation", () => {
    server.registerTool(
      "shipmail_get_automation",
      {
        title: "Get Automation",
        description: "Fetch one assistant automation by ID.",
        inputSchema: automationByIdInputSchema,
        outputSchema: automationOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_automation", automationOutputSchema, async () => ({
          automation: await client.automations.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_automation", () => {
    server.registerTool(
      "shipmail_create_automation",
      {
        title: "Create Automation",
        description:
          "Create and activate an assistant automation from an explicit reviewed definition. This persists behavior until paused or disabled.",
        inputSchema: createAutomationInputSchema,
        outputSchema: automationOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_automation", automationOutputSchema, async () => ({
          automation: await client.automations.create(
            stripIdempotencyKey(args),
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_update_automation", () => {
    server.registerTool(
      "shipmail_update_automation",
      {
        title: "Update Automation",
        description:
          "Change an automation's name, reviewed definition, or status. Definition changes create and activate a new immutable version.",
        inputSchema: updateAutomationInputSchema,
        outputSchema: automationOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_automation", automationOutputSchema, async () => {
          const { id, idempotency_key: _key, ...params } = args;
          return {
            automation: await client.automations.update(id, params, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_run_automation", () => {
    server.registerTool(
      "shipmail_run_automation",
      {
        title: "Run Automation",
        description: "Queue one run of a manual automation.",
        inputSchema: runAutomationInputSchema,
        outputSchema: automationRunOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_run_automation", automationRunOutputSchema, async () => ({
          automation_run: await client.automations.run(args.id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_test_automation", () => {
    server.registerTool(
      "shipmail_test_automation",
      {
        title: "Test Automation on a Message",
        description:
          "Dry-run an automation on one stored inbox message: each condition's result, whether it would run, and the actions it would take. Nothing is changed, queued or sent. Needs messages:read as well as automations:read. A semantic condition calls the classifier only when every other condition matched, and that call counts against the AI budget. Limited to 10 tests a minute per key.",
        inputSchema: testAutomationInputSchema,
        outputSchema: automationTestOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, mailbox_id, message_id }) =>
        runTool("shipmail_test_automation", automationTestOutputSchema, async () => ({
          automation_test: await client.automations.test(id, { mailbox_id, message_id }),
        })),
    );
  });

  registerIfAllowed("shipmail_get_booking_settings", () => {
    server.registerTool(
      "shipmail_get_booking_settings",
      {
        title: "Get Booking Settings",
        description:
          "Read the organization's saved booking accent, corners, badge setting and extra embed sites, and what its booking pages apply. A domain with its own theme overrides the organization theme on its pages.",
        inputSchema: z.object({}).strict(),
        outputSchema: bookingSettingsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async () =>
        runTool("shipmail_get_booking_settings", bookingSettingsOutputSchema, async () => ({
          booking_settings: await client.bookingSettings.get(),
        })),
    );
  });

  registerIfAllowed("shipmail_update_booking_settings", () => {
    server.registerTool(
      "shipmail_update_booking_settings",
      {
        title: "Update Booking Settings",
        description:
          "Update organization-wide booking branding and embed sites as an Owner or Admin. Without a paid plan or trial, a new theme, new embed sites and hiding the badge are refused; showing the badge is always allowed. All fields save together or not at all.",
        inputSchema: updateBookingSettingsInputSchema,
        outputSchema: bookingSettingsOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_booking_settings", bookingSettingsOutputSchema, async () => ({
          booking_settings: await client.bookingSettings.update(
            stripIdempotencyKey(args),
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_list_bookings", () => {
    server.registerTool(
      "shipmail_list_bookings",
      {
        title: "List Bookings",
        description:
          "List bookings and guest answers for permitted calendars, ordered by start time. The from bound is inclusive and the to bound is exclusive.",
        inputSchema: listBookingsInputSchema,
        outputSchema: bookingsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_bookings", bookingsOutputSchema, () => client.bookings.list(args)),
    );
  });

  registerIfAllowed("shipmail_list_booking_pages", () => {
    server.registerTool(
      "shipmail_list_booking_pages",
      {
        title: "List Booking Pages",
        description: "List booking pages in the authenticated organization.",
        inputSchema: listBookingPagesInputSchema,
        outputSchema: bookingPagesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_booking_pages", bookingPagesOutputSchema, async () =>
          client.bookingPages.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_booking_page", () => {
    server.registerTool(
      "shipmail_get_booking_page",
      {
        title: "Get Booking Page",
        description: "Fetch one booking page by ID.",
        inputSchema: bookingPageByIdInputSchema,
        outputSchema: bookingPageOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_booking_page", bookingPageOutputSchema, async () => ({
          booking_page: await client.bookingPages.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_get_booking_page_slots", () => {
    server.registerTool(
      "shipmail_get_booking_page_slots",
      {
        title: "Get Booking Page Slots",
        description:
          "List the open slots a booking page offers, exactly as its public page shows them, as UTC instants. Use this rather than calendar availability to answer which times a booking page offers.",
        inputSchema: getBookingPageSlotsInputSchema,
        outputSchema: bookingPageSlotsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id, from, to, duration }) =>
        runTool("shipmail_get_booking_page_slots", bookingPageSlotsOutputSchema, async () => ({
          booking_page_slots: await client.bookingPages.slots(id, { from, to, duration }),
        })),
    );
  });

  registerIfAllowed("shipmail_create_booking_page", () => {
    server.registerTool(
      "shipmail_create_booking_page",
      {
        title: "Create Booking Page",
        description:
          "Create a booking page exposing one mailbox's availability. Give weekly_hours (intervals per day, breaks allowed) or availability_days (0=Sunday..6=Saturday) with window_start_minutes and window_end_minutes. duration_options lets visitors pick a length. conferencing_provider is opt-in and must already be connected to the mailbox.",
        inputSchema: createBookingPageInputSchema,
        outputSchema: bookingPageOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_booking_page", bookingPageOutputSchema, async () => ({
          booking_page: await client.bookingPages.create(
            stripIdempotencyKey(args),
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_update_booking_page", () => {
    server.registerTool(
      "shipmail_update_booking_page",
      {
        title: "Update Booking Page",
        description:
          "Update a booking page. All fields optional; provide at least one. Set conferencing_provider to null to stop creating meeting links. questions, weekly_hours, date_overrides and duration_options replace the whole list. Set a limit or email field to null to turn it off.",
        inputSchema: updateBookingPageInputSchema,
        outputSchema: bookingPageOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_booking_page", bookingPageOutputSchema, async () => {
          const { id, idempotency_key: _key, ...params } = args;
          return {
            booking_page: await client.bookingPages.update(id, params, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_delete_booking_page", () => {
    server.registerTool(
      "shipmail_delete_booking_page",
      {
        title: "Delete Booking Page",
        description: "Delete a booking page by ID.",
        inputSchema: bookingPageByIdInputSchema,
        outputSchema: acknowledgmentOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async ({ id }) =>
        runTool("shipmail_delete_booking_page", acknowledgmentOutputSchema, async () => {
          await client.bookingPages.delete(id);
          return { result: { ok: true, id } };
        }),
    );
  });

  registerIfAllowed("shipmail_list_booking_links", () => {
    server.registerTool(
      "shipmail_list_booking_links",
      {
        title: "List Booking Links",
        description:
          "List one-off booking links in the authenticated organization, newest first. Filter by status: open, booked (used all of max_bookings), expired or revoked.",
        inputSchema: listBookingLinksInputSchema,
        outputSchema: bookingLinksOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_booking_links", bookingLinksOutputSchema, async () =>
          client.bookingLinks.list(args),
        ),
    );
  });

  registerIfAllowed("shipmail_get_booking_link", () => {
    server.registerTool(
      "shipmail_get_booking_link",
      {
        title: "Get Booking Link",
        description:
          "Fetch one one-off booking link by ID, with its public URL, offered times, bookings taken and status.",
        inputSchema: bookingLinkByIdInputSchema,
        outputSchema: bookingLinkOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_booking_link", bookingLinkOutputSchema, async () => ({
          booking_link: await client.bookingLinks.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_booking_link", () => {
    server.registerTool(
      "shipmail_create_booking_link",
      {
        title: "Create Booking Link",
        description:
          "Create a one-off booking link for one mailbox. Only create one when the user asked for it. It offers offered_ranges, or the weekly hours of source_page_id. The link stops taking bookings after max_bookings (default 1, null means unlimited) and after expires_at. Share the returned url with the person who should book.",
        inputSchema: createBookingLinkInputSchema,
        outputSchema: bookingLinkOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_booking_link", bookingLinkOutputSchema, async () => ({
          booking_link: await client.bookingLinks.create(
            stripIdempotencyKey(args),
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_update_booking_link", () => {
    server.registerTool(
      "shipmail_update_booking_link",
      {
        title: "Update Booking Link",
        description:
          "Update a one-off booking link that is not revoked. Fields left out keep their value; provide at least one. The link stops taking bookings after max_bookings (null means unlimited). The url and the bookings already taken stay.",
        inputSchema: updateBookingLinkInputSchema,
        outputSchema: bookingLinkOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_booking_link", bookingLinkOutputSchema, async () => {
          const { id, idempotency_key: _key, ...params } = args;
          return {
            booking_link: await client.bookingLinks.update(id, params, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_revoke_booking_link", () => {
    server.registerTool(
      "shipmail_revoke_booking_link",
      {
        title: "Revoke Booking Link",
        description:
          "Revoke a one-off booking link so it takes no more bookings. Only revoke when the user asked for it. This cannot be undone; the link stays readable with status revoked, and bookings already made are kept.",
        inputSchema: revokeBookingLinkInputSchema,
        outputSchema: bookingLinkOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_revoke_booking_link", bookingLinkOutputSchema, async () => ({
          booking_link: await client.bookingLinks.revoke(args.id, mutationOptions(args)),
        })),
    );
  });

  if (allowedTools) {
    const unknown = [...allowedTools].filter((name) => !knownTools.includes(name));
    if (unknown.length > 0) {
      throw new Error(`Unknown Shipmail MCP tool(s): ${unknown.join(", ")}`);
    }
  }

  return { knownTools, enabledTools };
}
