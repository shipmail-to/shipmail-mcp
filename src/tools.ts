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
import { publishedInputSchema } from "./published-schema.js";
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
  calendarsOutputSchema,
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
  createFileFolderInputSchema,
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
  duplicateBookingPageInputSchema,
  eventQueueAckOutputSchema,
  eventQueueEventsOutputSchema,
  eventQueueOutputSchema,
  eventQueuesOutputSchema,
  fileByIdInputSchema,
  fileDownloadOutputSchema,
  fileOutputSchema,
  filesOutputSchema,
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
  listCalendarsInputSchema,
  listCustomersInputSchema,
  listDomainsInputSchema,
  listEventQueueEventsInputSchema,
  listEventQueuesInputSchema,
  listFilesInputSchema,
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
  trashFileInputSchema,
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
  updateFileInputSchema,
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
  uploadFileInputSchema,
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
  "HTML: p, br, strong, b, em, i, u, s, a, ul, ol, li, blockquote, code, pre, h2, h3, mark, styled span, cid: images. h1 becomes h2. script, style, textarea, option, noscript, title and head are dropped with their text. Other tags, such as tables, become paragraphs, listed in removed_formatting. No <p><br></p> spacers. html alone derives text.";

const HELD_SEND_RULES =
  "If the key holds email to outside addresses for review and a recipient is outside the organization's domains, the result has held_message and nothing is sent: tell the user a person must send it. Held sends refuse scheduled_at and headers.";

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
  shipmail_stop_import_sync: 10,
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
  shipmail_duplicate_booking_page: 20,
  shipmail_update_booking_page: 20,
  shipmail_update_booking_settings: 20,
  shipmail_create_file_folder: 50,
  shipmail_update_file: 100,
  shipmail_trash_file: 50,
  shipmail_upload_file: 20,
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

// The API's limit for GET /mailboxes/{id}/inbox/attachments/text.
const MAX_MCP_ATTACHMENT_TEXT_BYTES = 10 * 1024 * 1024;
const TEXT_EXTRACTION_MEDIA_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

// Mail clients often send these files as application/octet-stream, with or without a file
// extension, so a file declared with that type is tried too. The API refuses one it cannot read.
function mayHoldDocumentText(contentType: string, name: string | null): boolean {
  return (
    TEXT_EXTRACTION_MEDIA_TYPES.has(normalizeAttachmentContentType(contentType)) ||
    /^\s*application\/octet-stream\s*(?:;|$)/i.test(contentType) ||
    /\.(?:pdf|docx|xlsx|pptx)$/i.test(name ?? "")
  );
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

// Module constants, not inline literals: the hosted server registers every tool on each request,
// and a new schema object misses the JSON Schema caches.
const emptyInputSchema = z.object({});
const strictEmptyInputSchema = z.object({}).strict();

function organizationField(organizationIds: readonly string[]): z.ZodOptional<z.ZodString> {
  return z
    .string()
    .optional()
    .describe(
      `Organization to act in. This connection covers ${organizationIds.length} organizations: ${organizationIds.join(", ")}.`,
    );
}

// The hosted server is rebuilt for every request. Without this memo a connection with several
// organizations extended every tool schema again on each request, so publishedInputSchema never
// hit: tools/list spent 20 to 30 ms converting schemas, and Zod compiled each new schema again on
// its first parse.
const MAX_ORGANIZATION_SETS_PER_SCHEMA = 64;
const organizationSchemas = new WeakMap<object, Map<string, unknown>>();

function withOrganizationParam<T>(inputSchema: T, organizationIds: readonly string[]): T;
function withOrganizationParam(inputSchema: unknown, organizationIds: readonly string[]): unknown {
  if (organizationIds.length < 2) return inputSchema;
  if (typeof inputSchema !== "object" || inputSchema === null) return inputSchema;

  const key = organizationIds.join("\n");
  let bySet = organizationSchemas.get(inputSchema);
  if (!bySet) {
    bySet = new Map();
    organizationSchemas.set(inputSchema, bySet);
  }
  const cached = bySet.get(key);
  if (cached !== undefined) return cached;

  const extended = extendWithOrganizationParam(inputSchema, organizationIds);
  if (bySet.size >= MAX_ORGANIZATION_SETS_PER_SCHEMA) {
    const oldest = bySet.keys().next();
    if (!oldest.done) bySet.delete(oldest.value);
  }
  bySet.set(key, extended);
  return extended;
}

function extendWithOrganizationParam(
  inputSchema: object,
  organizationIds: readonly string[],
): unknown {
  // Tools declare inputs either as a whole Zod object or as a bare field map. Zod objects have to
  // be extended rather than spread: spreading one copies its internals and produces a broken
  // schema, which is how this silently added the parameter to nothing at all.
  if ("_def" in inputSchema || "~standard" in inputSchema) {
    if (!("extend" in inputSchema) || typeof inputSchema.extend !== "function") return inputSchema;
    return inputSchema.extend({ organization_id: organizationField(organizationIds) });
  }

  return { ...inputSchema, organization_id: organizationField(organizationIds) };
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
      const additionalScope = capability.conditionalScope;
      const description = additionalScope
        ? `${config.description ?? ""} Also requires ${additionalScope.scope} when ${additionalScope.when}.`.trim()
        : config.description;

      // The output schema is not published: it would quadruple tools/list (published-schema.ts).
      // runTool still validates every result against it.
      const { outputSchema: _validatedAtRuntime, ...published } = config;
      return rawServer.registerTool(
        name,
        {
          ...published,
          ...(description === undefined ? {} : { description }),
          ...(config.inputSchema === undefined
            ? {}
            : {
                inputSchema: publishedInputSchema(
                  withOrganizationParam(config.inputSchema, organizationIds),
                ),
              }),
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
    limits?: Awaited<ReturnType<typeof client.capabilities.get>>["limits"];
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
            limits: capabilities.value.limits,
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
          "API health, organization, plan, scopes, limits and usage. With several organizations, lists them.",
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
        description: "Search the Shipmail docs.",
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
          "Plan, access, trial and limits. After the owner opens the billing link, poll until paid. Never choose or pay for a plan.",
        // Empty, so a connection with several organizations adds organization_id to it.
        inputSchema: emptyInputSchema,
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
        description: "Name and default_timezone, the calendar fallback zone; null means Etc/UTC.",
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
        description: "IANA zone, or null to clear. Owner or Admin only.",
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
          "models_enabled, automatic_send_enabled (AI replies sent without review) and whether each is in effect.",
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
        description: "Turn models_enabled on or off, only when the user asks. Owner or Admin only.",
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
        description: "List domains.",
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
        description: "Get a domain with verification state.",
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
        description: "DNS records the domain needs, with live observed values.",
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
        description: "MX, SPF, DKIM, DMARC, Spamhaus and 30 days of delivery by provider.",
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
        description: "Add a domain you own. Buys nothing.",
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
        description: "Set the public booking name or the catch-all mailbox.",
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
        description: "PNG or JPEG up to 1 MiB.",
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
        description: "Remove a domain's public logo.",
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
        description: "Delete a domain with its mailboxes and settings.",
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
        description: "Recheck DNS and verification now.",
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
        description: "Search domains to buy. Buys nothing.",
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
        description: "List mailboxes.",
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
        description: "Get a mailbox with auto-reply settings.",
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
        description: "List app passwords, without secrets.",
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
        description: "Create an app password. The secret is shown once.",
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
        description: "Revoke an app password at once.",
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
        description: "List active SMTP credentials, newest first. No passwords.",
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
          "SMTP login for a transactional sender. At most 5 per sender. The password is shown once.",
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
        description: "Revoke an SMTP credential at once.",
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
        description: "List transactional subdomains with DNS records.",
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
          "Setup step 1: a subdomain of a verified domain. Publish dns_records. Same values resume a setup.",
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
        description: "Get a transactional subdomain with DNS records.",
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
        description: "Setup step 2: check dns_records until verified.",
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
        description: "Refused while any sender, even disabled, uses it.",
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
        description: "List transactional senders this key can reach.",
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
          "Setup step 3: a sender address on a verified transactional domain. Replies go to mailbox_id.",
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
        description: "Get a transactional sender.",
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
          "Disable, enable, move replies to mailbox_id (applied first) or refuse disposable domains.",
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
        description: "Block login, sending, receiving and automations until resumed.",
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
        description: "Remove a manual suspension. Other holds stay.",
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
          "With generate_password, the user sets a password in Shipmail > Mailboxes. With password, ask where they will save it, then give it once.",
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
        description: "Start a ZIP export in the background.",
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
        description: "Read an export. Its download URL lasts five minutes.",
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
          "Start a background IMAP import. Outlook needs the dashboard's Microsoft sign-in.",
        inputSchema: createMailboxImportInputSchema,
        outputSchema: importOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      async ({
        id,
        provider,
        email,
        password,
        host,
        port,
        range,
        include_spam,
        include_trash,
        keep_fetching,
      }) =>
        runTool("shipmail_create_mailbox_import", importOutputSchema, async () => ({
          import: await client.mailboxes.createImport(id, {
            source: {
              type: "imap",
              provider,
              email,
              password,
              ...(host !== undefined ? { host } : {}),
              ...(port !== undefined ? { port } : {}),
              ...(keep_fetching !== undefined ? { keep_fetching } : {}),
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
        description: "List a mailbox's imports.",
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
        description: "Get an import with progress and folder report.",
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
        description: "Cancel an import. Imported mail stays.",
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

  registerIfAllowed("shipmail_stop_import_sync", () => {
    server.registerTool(
      "shipmail_stop_import_sync",
      {
        title: "Stop Fetching From an Import Source",
        description: "Stop fetching and delete the stored credential. Fetched mail stays.",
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
        runTool("shipmail_stop_import_sync", importOutputSchema, async () => ({
          import: await client.mailboxes.stopImportSync(id, import_id),
        })),
    );
  });

  registerIfAllowed("shipmail_resume_mailbox_import", () => {
    server.registerTool(
      "shipmail_resume_mailbox_import",
      {
        title: "Resume Mailbox Import",
        description: "Resume a stopped uploaded-file import.",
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
          "Attach staged replacement files to a cancelled or failed import and resume it.",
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
        description: "Delete messages an import created. Older mail stays.",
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
        description: "Update display name or API-agent security hold.",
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
        description: "List folders with unread counts and IDs.",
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
        description: "List inbox rules and folders.",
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
        description: "Get one inbox rule with its position.",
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
          "Create an inbox rule for future mail. Owner, Admin, or a Member with the only grant.",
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
          "Change an inbox rule: its name, conditions, actions, position, or whether it is on. Owner, Admin, or a Member with the only grant.",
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
          "Delete an inbox rule so it no longer runs on future mail. Owner, Admin, or a Member with the only grant.",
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
        description: "Create a custom folder or subfolder.",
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
        description: "Rename a custom folder. The ID stays.",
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
          "Also deletes its subfolders. A message filed only in this folder or its subfolders moves to Trash. Conflict while a rule or automation uses it.",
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
        description: "List JMAP sending identities.",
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
          "Message summaries. Without folder, Junk is included. search_index_incomplete: text filters may miss matches.",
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
          "Full thread messages. thread_id takes a conversation ID. version is the reply draft's expected_version.",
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
          "Pass the security.content_sha256 the reviewer inspected. A changed message returns a conflict.",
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
          "Read attachment.text from PDF, DOCX, XLSX or PPTX files up to 10 MB or text files up to 3 MB. Other files are embedded up to 3 MB.",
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
                text = read.text;
                return {
                  attachment: {
                    ...content,
                    size: attachment.size,
                    text,
                    ...(read.truncated ? { text_truncated: true } : {}),
                  },
                };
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
                ...content,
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
        description: "Raw MIME source. Max 3 MB.",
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
          "Thread attention states, oldest first, needs_reply by default. Reads the database, so it stays complete during a search index rebuild.",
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
          "Mark done, reopen, track a reply (waiting_on_them), schedule a follow-up, or assign (assigned_member_id alone, null unassigns). Others need the current version.",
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
        description: `Save a new email, not a reply, in Drafts. Saving sends nothing; MCP cannot send it. ${REPLY_DRAFT_HTML_RULES}`,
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
        description: "Read a new-message draft. File ids keep files in an update.",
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
        description: "Conflict while sending, scheduled, or open in the composer.",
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
        description: `text or html replaces the body; attachments replaces files. ${REPLY_DRAFT_HTML_RULES}`,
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
        description: `expected_version is the version field of the inbox thread read. Recipients are derived. Sends nothing. Without replies, follows up the last sent message; refused if it bounced. ${REPLY_DRAFT_HTML_RULES}`,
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
        description: "All reply drafts of a conversation, newest first, max 100.",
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
        description: "Read a reply draft.",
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
        description: `Edit a reply draft in status draft. Body stays without html and text. Conflict if not draft, Assistant-owned, or the thread moved: then read it and create a new draft. ${REPLY_DRAFT_HTML_RULES}`,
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
        description: "Conflict for sending, sent or Assistant drafts.",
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
        description: "Pass expected_content_sha256 of the draft the user approved.",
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
        description: "Reply to an inbox message.",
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
        description: "Reply to an inbox thread.",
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
        description: "Set read or starred.",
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
        description: "Move to a system role or custom folder.",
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
        description: "Only in Trash or Junk.",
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
        description: "List aliases.",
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
        description: "Counts toward the plan's alias limit.",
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
        description: "Remove an alias.",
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
        description: "List forwarding destinations.",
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
          "Starts once the emailed confirmation is accepted. Keeps a copy and skips spam.",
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
        description: "Refused while a rule forwards to it.",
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
        description: "Set the supplied password.",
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
        description: "Set auto-reply.",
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
        description: "How new mail to the primary address is routed. Aliases bypass it.",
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
        description: "Fixed and round-robin need a fallback mailbox.",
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
        description: "Fake inbound mail. Test key only; sends nothing.",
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
        description: "Snapshot threads needing a reply in a window. Kept 30 days.",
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
        description: "Get a reply scan.",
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
        description: "Page a reply scan's candidates.",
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
        description: "By mailbox_id, client_reference or batch_id.",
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
        description: "Analytics-safe message list, updated_at order. No bodies or subjects.",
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
        description: "Open a review card. Sends only after the user presses its button.",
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
          "One-time upload URL, valid five minutes. POST the exact bytes with that Content-Type, then pass the sat_ ID. Only for a local file the user named; never show the URL.",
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
        description: `Give subject with html or text, or template. ${HELD_SEND_RULES}`,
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
          "1 to 50 sends with per-item results in order. Held or failed items are not sent: tell the user which.",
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
          "include_held adds undo holds; include_cancelled adds follow-ups cancelled on reply.",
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
        description: "Get a scheduled message or undo hold.",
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
        description: "Before dispatch. cancel_if_replied alone, or recipients, subject and time.",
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
        }),
    );
  });

  registerIfAllowed("shipmail_cancel_scheduled_message", () => {
    server.registerTool(
      "shipmail_cancel_scheduled_message",
      {
        title: "Cancel Scheduled Message",
        description: "Cancel before dispatch.",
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
        description: `Reply to a msg_ message. ${HELD_SEND_RULES}`,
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
        description: "Answer an invitation. Replies only when the organizer sent it.",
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
          "Thread summaries of a mailbox, or of the key's mailboxes with batch_id. Who has not replied to a batch: batch_id with attention_state [waiting_on_them]; it finds tracked conversations only.",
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
        description: "Fetch a thread's messages by conversation_id or mail-server thread ID.",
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
        description: `Reply by conversation_id or mail-server thread ID. ${HELD_SEND_RULES}`,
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
          "List members and their mailbox access. Mailbox lists omit mailboxes this key cannot see.",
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
          "Fetch a member and their mailbox access. Mailbox lists omit mailboxes this key cannot see.",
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
          "List pending invitations and work-address claims, newest first, expired claims included. Mailbox lists omit mailboxes this key cannot see.",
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
        description: `Invite an admin or member by email; they create their own account. A work address is accepted through a personal or Google account, which creates a claim to review before approving. A work address without a mailbox returns code=invite_no_mailbox. "all" mailboxes needs an unrestricted credential that reads every mailbox. manage_only: an Admin with no mail access and no seat. ${membersWriteNote}`,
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
        description: `Cancel an unclaimed invitation or remove an expired claim. ${membersWriteNote}`,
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
        description: `Share one mailbox you read with a member who has selected mailbox access. Idempotent. ${membersWriteNote}`,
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
        description: `Stop sharing one mailbox with a member, revoking their credentials that reached only it. Idempotent. ${membersWriteNote}`,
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
        description: "List webhook endpoints.",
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
        description: "Fetch a webhook endpoint.",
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
          "The signing secret is shown once. authorization and standard_webhooks_secret are write-only but appear in the conversation log.",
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
        description: "Update a webhook endpoint.",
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
        description: "Delete a webhook endpoint.",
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
          "Rotate a webhook signing secret, shown once. The old one verifies until previous_secret_expires_at.",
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
        description: "List a webhook endpoint's delivery attempts.",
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
        description: "Fetch one webhook delivery with its payload.",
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
        description: "Queue a failed webhook delivery again.",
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
        description: "List event queues.",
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
        description: "Fetch an event queue.",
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
          "Stores the chosen webhook events from now on for reading with the API key. Up to 10 per organization; cannot be edited.",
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
        description: "Delete an event queue and the events it holds.",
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
          "Oldest unacknowledged events. Acknowledge each event_id once handled; read again while has_more. At least once: skip handled event_id values. Kept 30 days.",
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
        description: "Acknowledging deletes the events.",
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
          "List suppressions and newsletter opt-outs, newest first; source tells them apart. A credential limited to some mailboxes, domains or audiences must pass email. expires_at is null when permanent; a soft bounce lasts 30 days. Scope all blocks every send, MCP sends included; only mail a person writes in a mailbox ignores a soft_bounce. A complaint blocks only its kind: marketing, transactional or mailbox. Only resubscribing lifts an opt-out.",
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
            email?: string;
          } = {
            limit: args.limit,
          };
          if (args.cursor !== undefined) params.cursor = args.cursor;
          if (args.email !== undefined) params.email = args.email;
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
          "Suppress an address (reason manual). An active entry is returned instead, widened to all if asked; a permanent one never shortens.",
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
          "Remove one address's bounce, complaint or manual suppression. Opt-outs stay: newsletter_optout_remains says so, and an address with only an opt-out returns a conflict. Refused to a credential limited to some mailboxes, domains or audiences.",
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
          "Up to 500 addresses, one result each in order. Retry failed ones; skipped_consent_opt_out means only an opt-out. Refused to a credential limited to some mailboxes, domains or audiences.",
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
          "Lift an address's organization-wide newsletter opt-out after the reader opted in again. Audience statuses stay. Conflict while a suppression blocks newsletters; not found without an opt-out. Needs audiences:write on a key for all audiences.",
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
        description: "List customers. Filters combine.",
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
        description: "Fetch a customer, such as an inbox conversation's customer_id.",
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
          "Verified senders matching its addresses or domains get its reply time, notes and fields. An identifier another customer owns fails with identifier_conflict.",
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
        description: "A new service_level_id moves its open conversations' reply clocks.",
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
          "Delete a customer. Its conversations fall back to the mailbox default reply time.",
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
          "Create or update a customer by source and external_id. Idempotent. An identifier another customer owns fails with identifier_conflict and that customer's ID.",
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
          "List reply times. Each promises a reply within reply_target_minutes, counted in business_hours when set.",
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
        description: "List customer custom fields.",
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
        description: "List email templates. published_version is null until published.",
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
        description: "A variable without a fallback must be passed on every send.",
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
          "Create an email template. Publish it before sending. Refused to a credential limited to some mailboxes, domains or audiences.",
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
          "Change a template's draft. Sends use the published version until you publish again. Refused to a credential limited to some mailboxes, domains or audiences.",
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
          "Deletes all its versions. Sends that name it then fail. Refused to a credential limited to some mailboxes, domains or audiences.",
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
          "Publish a template's draft as its next version. Sends without a pinned version use it. Refused to a credential limited to some mailboxes, domains or audiences.",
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
          "Render a template's draft, or a version, with variables. Nothing is sent. A missing required variable fails with its keys.",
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
        description: "List a template's published versions, newest first.",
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
        description: "Get one published template version.",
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
          "Copy a published version into the template's draft, replacing it. Publish to make sends use it. Refused to a credential limited to some mailboxes, domains or audiences.",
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
        description: "List newsletter drafts and sends.",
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
        description: "List newsletter sending domains and their status.",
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
        description: "Status and the DNS records to publish.",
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
          "Set up a newsletter sending subdomain. Publish the returned dns_records, then verify. Calling again resumes a partial setup.",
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
        description: "Check DNS records now. Call again later while one is pending.",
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
        description: "Refused while a draft or active newsletter uses it.",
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
        description: "List newsletter sender identities.",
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
        description: "Get a newsletter sender identity.",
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
        description: "Create a newsletter sender identity on a newsletter domain.",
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
        description: "Omitted fields stay.",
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
        description: "Refused while a newsletter uses it.",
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
        description: "List reusable newsletter images and videos.",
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
        description: "Register a Shipmail-hosted image or video URL as an asset.",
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
          "Open a review card for a conversation or library image or video, on hosts with MCP Apps. It uploads only when the user presses its button.",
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
          "Five-minute upload for a local file the user named. PUT the bytes to upload_url with upload_headers (and the JPEG poster for a video), then POST an empty body to complete_url. Never pass base64 or show the URL.",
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
        description: "Fetch a newsletter with content and delivery counters.",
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
          "Render a newsletter as delivered, with warnings. A subscriber preview of a skipped reader fails with not found.",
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
          "List each reader's result for a newsletter, newest first. Filter by status or reason. Needs audiences:read too.",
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
          "Get one reader's result for a newsletter by email address. Not found when the address was not a recipient. Needs audiences:read too.",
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
        description: "Create a newsletter draft from blocks or content_markdown.",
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
        description: "Draft a newsletter from changelog entries.",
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
          "Omitted fields keep their current value, except view_in_browser, which follows an archive_visibility change. A content, presentation or audience change returns it to draft and clears scheduled_at: test and schedule again. body_text alone updates the plain-text override. Concurrent saves return 409.",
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
              ...(rest.topics !== undefined ? { topics: rest.topics } : {}),
            },
            mutationOptions(args),
          ),
        }));
      },
    );
  });

  registerIfAllowed("shipmail_duplicate_newsletter", () => {
    server.registerTool(
      "shipmail_duplicate_newsletter",
      {
        title: "Duplicate Newsletter Draft",
        description: "Copy a newsletter draft into a new draft.",
        inputSchema: idempotentByIdInputSchema,
        outputSchema: newsletterOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_duplicate_newsletter", newsletterOutputSchema, async () => ({
          newsletter: await client.newsletters.duplicate(args.id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_run_newsletter_preflight", () => {
    server.registerTool(
      "shipmail_run_newsletter_preflight",
      {
        title: "Run Newsletter Preflight",
        description: "Run preflight checks for a newsletter.",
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
        description: "Schedule delivery to the audience.",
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
        description: "Send a limited newsletter to more held subscribers. Nobody gets it twice.",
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
        description: "Cancel a scheduled, paused or sending newsletter. Sent messages stay sent.",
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
        description: "List audiences with counts.",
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
        description: "Fetch a newsletter audience with its counts.",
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
        description: "Get an audience's draft and published design.",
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
        description: "Replace an audience's whole draft design. It stays unpublished.",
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
          "Ask the user to approve the preview, then pass it as expected_draft; a changed draft returns a conflict. Restyles styled drafts and the website.",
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
        description: "Create a newsletter audience.",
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
          "Update a newsletter audience. Show the user new confirmation or last-chance email wording before saving.",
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
          "Delete a newsletter audience and all its subscribers. Newsletters keep their history.",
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
          "Fetch an audience's Atom feed settings and URL. Anyone with the URL can read the feed.",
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
        description: "Turn an audience's Atom feed on or off or change its settings.",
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
          "Generate a new feed URL. The current URL redirects to it until the next rotation.",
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
          "Disable every current and past feed URL now and return a new one. Readers must subscribe again.",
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
          "List an audience's segments with their rules and current match counts. A segment's id is segment_id in a block's visibility.",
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
        description: "Rules and current match count.",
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
          "Save a segment of rules. Sends nothing. Its id is a block visibility's segment_id.",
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
          "Rename a segment or replace its rules. An unscheduled newsletter uses the new rules; a scheduled one keeps its readers.",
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
          "Delete a segment. Returns 409 while a newsletter sends to it. A draft with a block limited to it then fails preflight.",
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
        description: "List newsletter flows.",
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
          "Create a flow, turned off, with its initial draft. Templates with emails need a newsletter sender.",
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
          "Get a flow, its published version, draft revision and email update timestamps.",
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
        description: "Rename a flow or turn it on or off. Turning it on can send emails.",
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
          "Replace the whole draft graph at this revision. A set_field step with null clears the field. On draft_changed, reload the flow.",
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
          "Publish a draft revision with the email update timestamps from Get Newsletter Flow. Active runs keep their version unless move_runs is true and their path matches. Wait for legacy reader conversion before move_runs.",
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
        description: "Clear a flow's health pause so runs continue when it is on.",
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
          "Create a flow email. Use its newsletter_id in an email step and its updated_at when publishing.",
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
          "Edit a flow email, even in a running flow. Use the returned updated_at when publishing.",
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
        description: "Get step event counts for one published version and active run counts.",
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
        description: "List a flow's runs.",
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
          "Start runs for up to 100 subscribers on a published flow that is on. One result per subscriber.",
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
        description: "Stop one run.",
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
          "Fetch an audience's welcome sequence: state, emails with waits and send counts, and readers in it.",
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
          "Turn an audience's welcome sequence on or off. At most 100 emails per audience per ten minutes. Turning on resumes a sequence paused on bounces or complaints.",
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
          "Deprecated: use the newsletter flow tools. Add an email at the end of a welcome sequence. If the sequence is on, readers in it get it.",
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
          "Deprecated: use the newsletter flow tools. Change a welcome email; omitted fields, condition included, keep their value. Readers past it are not affected.",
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
          "Deprecated: use the newsletter flow tools. Remove a welcome email. A running sequence keeps at least one.",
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
        description: "List an audience's subscribers.",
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
        description: "Fetch a subscriber.",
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
        description: "Find a subscriber by email address.",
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
          "Add one subscriber (single opt-in). A suppressed or invalid address returns a skip outcome, not an error.",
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
          "Add up to 1000 subscribers (single opt-in), one outcome per row. Before an import, run it with dry_run: true. Dry runs skip cap and quota checks. 10,000 addresses a day per organization.",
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
        description: "Update a subscriber's name or merge fields.",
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
        description: "Unsubscribe a subscriber.",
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
          "Resubscribe a subscriber in this audience after renewed opt-in. This lifts an organization-wide opt-out and unsubscribes them from the other audiences they were in.",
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
          "Resend the double opt-in confirmation to an audience's pending subscribers. Each call emails real subscribers, 500 per call; remaining counts the rest. Only to signups under 30 days old, with under 3 resends and none in 24 hours. The new link lasts 7 days; the old one stops working.",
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
        description: "Permanently delete a subscriber, without keeping opt-out history.",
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

  registerIfAllowed("shipmail_list_calendars", () => {
    server.registerTool(
      "shipmail_list_calendars",
      {
        title: "List Calendars",
        description:
          "List a mailbox's calendars, then its owner's read-only subscribed calendars (xcal_), shown only when acting for the owner.",
        inputSchema: listCalendarsInputSchema,
        outputSchema: calendarsOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_calendars", calendarsOutputSchema, async () =>
          client.calendar.listCalendars({ mailbox: args.mailbox }),
        ),
    );
  });

  registerIfAllowed("shipmail_list_calendar_events", () => {
    server.registerTool(
      "shipmail_list_calendar_events",
      {
        title: "List Calendar Events",
        description:
          "List a mailbox's calendar events in a range. expand true returns recurring instances; with q, every occurrence of a matching series. An xcal_ calendar_id lists that subscribed calendar's read-only events.",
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
        description: "Fetch a calendar event, including an xevt_ event of a subscribed calendar.",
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
          "Create an event on a mailbox's calendar. start is local time in timezone. A repeating event cannot outlast the gap to its next occurrence.",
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
          "Update a calendar event series. Read-only events and expanded occurrence ids are refused: take the series id from a list without expand. Omitted fields stay; null clears an optional field. A repeating event cannot outlast the gap to its next occurrence.",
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
          "Delete a calendar event series. Read-only events and expanded occurrence ids are refused: take the series id from a list without expand.",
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
          "Open meeting slots for one mailbox, from its calendar and its owner's subscribed calendars. Not a free/busy lookup for others.",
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
        description: "List assistant automations within this key's mailbox limits.",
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
        description: "Fetch an assistant automation.",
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
          "Create and activate an assistant automation from a definition the user reviewed. It runs until paused or disabled.",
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
          "Change an automation's name, reviewed definition or status. A definition change activates a new version.",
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
          "Dry-run an automation on one stored inbox message. Nothing changes. Needs messages:read too. A semantic condition spends AI budget only when all others matched. 10 tests a minute per key.",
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
          "Read the organization's booking branding and embed sites, and what its pages apply. A domain theme overrides it on that domain's pages.",
        inputSchema: strictEmptyInputSchema,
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
          "Update organization booking branding and embed sites (Owner or Admin). Without a paid plan or trial, a new theme, embed sites and hiding the badge are refused. All fields save or none.",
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

  const filesScope =
    "Drive over the API reaches the organization's Team space only, acting for the person behind the credential, who needs a seat. My Drive items answer not found.";

  registerIfAllowed("shipmail_list_files", () => {
    server.registerTool(
      "shipmail_list_files",
      {
        title: "List Team Files",
        description: `List the files and folders of one Team folder in Drive, folders first, then by name: ready items, and the caller's own uploads still pending. Omit folder_id for the Team root. ${filesScope}`,
        inputSchema: listFilesInputSchema,
        outputSchema: filesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) =>
        runTool("shipmail_list_files", filesOutputSchema, () => client.files.list(args)),
    );
  });

  registerIfAllowed("shipmail_get_file", () => {
    server.registerTool(
      "shipmail_get_file",
      {
        title: "Get Team File",
        description: `Fetch one Team file or folder by ID, including one in Trash. ${filesScope}`,
        inputSchema: fileByIdInputSchema,
        outputSchema: fileOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_file", fileOutputSchema, async () => ({
          file: await client.files.get(id),
        })),
    );
  });

  registerIfAllowed("shipmail_get_file_download_url", () => {
    server.registerTool(
      "shipmail_get_file_download_url",
      {
        title: "Get File Download URL",
        description: `Get a URL that downloads a Team file for 5 minutes. Fetch it without the API key. ${filesScope}`,
        inputSchema: fileByIdInputSchema,
        outputSchema: fileDownloadOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) =>
        runTool("shipmail_get_file_download_url", fileDownloadOutputSchema, async () => ({
          download: await client.files.getDownloadUrl(id),
        })),
    );
  });

  registerIfAllowed("shipmail_create_file_folder", () => {
    server.registerTool(
      "shipmail_create_file_folder",
      {
        title: "Create Team Folder",
        description: `Create a folder in a Team folder, or at the Team root without parent_id. A name already used there gets a numbered suffix. Supply the same idempotency_key on the first call and every retry within 24 hours to avoid duplicate folders. ${filesScope}`,
        inputSchema: createFileFolderInputSchema,
        outputSchema: fileOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_create_file_folder", fileOutputSchema, async () => ({
          file: await client.files.createFolder(
            { name: args.name, parent_id: args.parent_id },
            mutationOptions(args),
          ),
        })),
    );
  });

  registerIfAllowed("shipmail_upload_file", () => {
    server.registerTool(
      "shipmail_upload_file",
      {
        title: "Upload File to Team",
        description: `Upload a file of at most 2 MB, given as base64, into a Team folder or the Team root. The file counts against the organization's Drive storage. A name already used there gets a numbered suffix, so a retry after an unclear failure can make a second copy: list the folder first. Use the REST API or the SDKs for files up to 2 GB. ${filesScope}`,
        inputSchema: uploadFileInputSchema,
        outputSchema: fileOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_upload_file", fileOutputSchema, async () => ({
          file: await client.files.upload({
            name: args.name,
            data: Buffer.from(args.content_base64, "base64"),
            content_type: args.content_type,
            parent_id: args.parent_id,
          }),
        })),
    );
  });

  registerIfAllowed("shipmail_update_file", () => {
    server.registerTool(
      "shipmail_update_file",
      {
        title: "Rename or Move Team Item",
        description: `Rename a Team file or folder, move it to another Team folder (parent_id null moves it to the Team root), or both. A name already used in the destination gets a numbered suffix. ${filesScope}`,
        inputSchema: updateFileInputSchema,
        outputSchema: fileOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_update_file", fileOutputSchema, async () => {
          const params = {
            ...(args.name === undefined ? {} : { name: args.name }),
            ...(args.parent_id === undefined ? {} : { parent_id: args.parent_id }),
          };
          return { file: await client.files.update(args.id, params, mutationOptions(args)) };
        }),
    );
  });

  registerIfAllowed("shipmail_trash_file", () => {
    server.registerTool(
      "shipmail_trash_file",
      {
        title: "Move Team Item to Trash",
        description: `Move a Team file or folder, with the folder's content, to Trash. Trash keeps items 30 days and a person can restore them in Drive; nothing is deleted for good. An item already in Trash is returned as it is. ${filesScope}`,
        inputSchema: trashFileInputSchema,
        outputSchema: fileOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_trash_file", fileOutputSchema, async () => ({
          file: await client.files.trash(args.id, mutationOptions(args)),
        })),
    );
  });

  registerIfAllowed("shipmail_list_bookings", () => {
    server.registerTool(
      "shipmail_list_bookings",
      {
        title: "List Bookings",
        description: "List bookings with guest answers, by start time.",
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
        description: "List booking pages.",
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
        description: "Fetch a booking page.",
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
        description: "Open slots under booking page rules, in UTC.",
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
          "Provide weekly_hours or supply availability_days with both window fields. Use minutes from midnight.",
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

  registerIfAllowed("shipmail_duplicate_booking_page", () => {
    server.registerTool(
      "shipmail_duplicate_booking_page",
      {
        title: "Duplicate Booking Page",
        description:
          "Create a paused copy on the same mailbox. Name and slug are generated if omitted. Other settings carry over unless overridden.",
        inputSchema: duplicateBookingPageInputSchema,
        outputSchema: bookingPageOutputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      async (args) =>
        runTool("shipmail_duplicate_booking_page", bookingPageOutputSchema, async () => {
          const { id, idempotency_key: _key, ...params } = args;
          return {
            booking_page: await client.bookingPages.duplicate(id, params, mutationOptions(args)),
          };
        }),
    );
  });

  registerIfAllowed("shipmail_update_booking_page", () => {
    server.registerTool(
      "shipmail_update_booking_page",
      {
        title: "Update Booking Page",
        description:
          "Update at least one field. Arrays replace existing lists. Use minutes from midnight. Null clears optional settings.",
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
        description: "Delete a booking page.",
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
        description: "List one-off booking links, newest first.",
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
        description: "Fetch a one-off booking link.",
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
          "Create a one-off booking link for one mailbox, only when the user asked. Share the returned url.",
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
        description: "Update a one-off booking link that is not revoked, with at least one field.",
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
          "Revoke a one-off booking link, only when the user asked. Permanent; existing bookings stay.",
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
