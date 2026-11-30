// Compile-time drift check between the SDK *request* parameter types and the
// MCP package's Zod *input* schemas. The existing sdk-alignment.test.ts covers
// response shapes (entity types like Domain, Mailbox, Webhook). This file
// covers the inverse direction: every key the SDK accepts in a request body
// must be present in the matching MCP input schema, and every key the MCP
// schema declares must either map to an SDK request key or to a documented
// MCP-only field (idempotency_key, id-as-path-param).
//
// If either direction fails, this file fails to typecheck. Mechanism mirrors
// `KeysMatch` from sdk-alignment.test.ts.
import { describe, test } from "bun:test";
import type {
  CreateAutomationParams,
  CreateBookingPageParams,
  CreateCalendarEventParams,
  CreateDomainParams,
  CreateEventQueueParams,
  CreateMailboxAppPasswordParams,
  CreateMailboxFolderParams,
  CreateMailboxForwardingParams,
  CreateMailboxParams,
  CreateNewsletterFromChangelogParams,
  CreateNewsletterParams,
  CreateSmtpCredentialParams,
  CreateTemplateParams,
  CreateTransactionalDomainParams,
  CreateTransactionalSenderParams,
  CreateWebhookParams,
  InjectSandboxInboundParams,
  ListInboxMessagesParams,
  ListInboxThreadsParams,
  ListNewsletterRecipientsParams,
  ListSuppressionsParams,
  MoveInboxMessageParams,
  PreviewNewsletterParams,
  RenderTemplateParams,
  ReplyToMessageParams,
  ReplyToThreadParams,
  ResetMailboxPasswordParams,
  ScheduleNewsletterParams,
  SearchDomainsParams,
  SendMessageParams,
  SendNewsletterTestParams,
  TestAutomationParams,
  UpdateAudienceFeedParams,
  UpdateAutomationParams,
  UpdateAutoReplyParams,
  UpdateBookingPageParams,
  UpdateCalendarEventParams,
  UpdateDomainParams,
  UpdateInboxMessageParams,
  UpdateMailboxFolderParams,
  UpdateMailboxParams,
  UpdateNewsletterParams,
  UpdateOrganizationAiSettingsParams,
  UpdateOrganizationParams,
  UpdateTemplateParams,
  UpdateTransactionalSenderParams,
  UpdateWebhookParams,
} from "shipmail";
import type { z } from "zod/v4";

import type {
  autoReplyInputSchema,
  createAutomationInputSchema,
  createBookingPageInputSchema,
  createCalendarEventInputSchema,
  createDomainInputSchema,
  createEventQueueInputSchema,
  createMailboxAppPasswordInputSchema,
  createMailboxFolderInputSchema,
  createMailboxForwardingInputSchema,
  createMailboxInputSchema,
  createNewsletterFromChangelogInputSchema,
  createNewsletterInputSchema,
  createSmtpCredentialInputSchema,
  createTemplateInputSchema,
  createTransactionalDomainInputSchema,
  createTransactionalSenderInputSchema,
  createWebhookInputSchema,
  injectSandboxInboundInputSchema,
  listMailboxInboxMessagesInputSchema,
  listMailboxInboxThreadsInputSchema,
  listNewsletterRecipientsInputSchema,
  listSuppressionsInputSchema,
  moveInboxMessageInputSchema,
  previewNewsletterInputSchema,
  previewTemplateInputSchema,
  replyToMessageInputSchema,
  replyToThreadInputSchema,
  resetPasswordInputSchema,
  scheduleNewsletterInputSchema,
  searchDomainsInputSchema,
  sendMessageInputSchema,
  sendNewsletterTestInputSchema,
  testAutomationInputSchema,
  updateAudienceFeedInputSchema,
  updateAutomationInputSchema,
  updateBookingPageInputSchema,
  updateCalendarEventInputSchema,
  updateDomainInputSchema,
  updateInboxMessageInputSchema,
  updateMailboxFolderInputSchema,
  updateMailboxInputSchema,
  updateNewsletterInputSchema,
  updateOrganizationAiSettingsInputSchema,
  updateOrganizationInputSchema,
  updateTemplateInputSchema,
  updateTransactionalSenderInputSchema,
  updateWebhookInputSchema,
} from "../schemas.js";

// MCP-only request fields that intentionally have no SDK counterpart:
// - `idempotency_key` is the optional MCP-supplied idempotency key. The SDK
//   takes this through MethodOptions, not the params object.
// - `id` is the path parameter for tools that wrap "PATCH /thing/:id" or
//   "POST /thing/:id/sub-action". The SDK passes id as the first positional
//   argument, separate from params.
// - `folder_id` and `message_id` are second path parameters for nested tools.
type StripMcpOnly<T> = Omit<T, "idempotency_key" | "id" | "folder_id" | "message_id">;
type StripMcpOnlyKeepFolderId<T> = Omit<T, "idempotency_key" | "id">;
type StripAudienceFeedPath<T> = Omit<T, "idempotency_key" | "audience_id">;

// SDK fields that the MCP intentionally does not expose. Keep this list
// honest: every entry should match a documented design choice. If the list
// grows, document why in the threat-model / runbook.
// MCP forces explicit mailbox_id and accepts staged IDs only. The SDK retains
// deprecated REST base64 attachments for non-MCP callers during this release.
type SendMessageSdkOnly = "attachments" | "from";
// MCP reply tools take staged attachment IDs only; inline base64 stays a REST and SDK option.
type ReplySdkOnly = "attachments";

type Keys<T> = keyof T;
type KeysMatch<A, B> = [Exclude<Keys<A>, Keys<B>>] extends [never]
  ? [Exclude<Keys<B>, Keys<A>>] extends [never]
    ? true
    : { error: "MCP schema has fields the SDK type does not"; extra: Exclude<Keys<B>, Keys<A>> }
  : { error: "SDK type has fields the MCP schema does not"; missing: Exclude<Keys<A>, Keys<B>> };

type AssertTrue<T extends true> = T;

// One assertion per (SDK request type, MCP input schema) pair.
type _CreateDomain = AssertTrue<
  KeysMatch<CreateDomainParams, StripMcpOnly<z.infer<typeof createDomainInputSchema>>>
>;
type _CreateAutomation = AssertTrue<
  KeysMatch<CreateAutomationParams, StripMcpOnly<z.infer<typeof createAutomationInputSchema>>>
>;
type _UpdateAutomation = AssertTrue<
  KeysMatch<UpdateAutomationParams, StripMcpOnly<z.infer<typeof updateAutomationInputSchema>>>
>;
type _TestAutomation = AssertTrue<
  KeysMatch<
    TestAutomationParams,
    StripMcpOnlyKeepFolderId<z.infer<typeof testAutomationInputSchema>>
  >
>;
type _CreateBookingPage = AssertTrue<
  KeysMatch<CreateBookingPageParams, StripMcpOnly<z.infer<typeof createBookingPageInputSchema>>>
>;
type _UpdateBookingPage = AssertTrue<
  KeysMatch<UpdateBookingPageParams, StripMcpOnly<z.infer<typeof updateBookingPageInputSchema>>>
>;
type _CreateCalendarEvent = AssertTrue<
  KeysMatch<CreateCalendarEventParams, StripMcpOnly<z.infer<typeof createCalendarEventInputSchema>>>
>;
type _UpdateCalendarEvent = AssertTrue<
  KeysMatch<UpdateCalendarEventParams, StripMcpOnly<z.infer<typeof updateCalendarEventInputSchema>>>
>;
type _UpdateAudienceFeed = AssertTrue<
  KeysMatch<
    UpdateAudienceFeedParams,
    StripAudienceFeedPath<z.infer<typeof updateAudienceFeedInputSchema>>
  >
>;
type _UpdateDomain = AssertTrue<
  KeysMatch<UpdateDomainParams, StripMcpOnly<z.infer<typeof updateDomainInputSchema>>>
>;
type _SearchDomains = AssertTrue<
  KeysMatch<SearchDomainsParams, StripMcpOnly<z.infer<typeof searchDomainsInputSchema>>>
>;
type _CreateMailbox = AssertTrue<
  KeysMatch<CreateMailboxParams, StripMcpOnly<z.infer<typeof createMailboxInputSchema>>>
>;
type _CreateMailboxAppPassword = AssertTrue<
  KeysMatch<
    CreateMailboxAppPasswordParams,
    StripMcpOnly<z.infer<typeof createMailboxAppPasswordInputSchema>>
  >
>;
type _CreateSmtpCredential = AssertTrue<
  KeysMatch<
    CreateSmtpCredentialParams,
    StripMcpOnly<z.infer<typeof createSmtpCredentialInputSchema>>
  >
>;
type _CreateTransactionalDomain = AssertTrue<
  KeysMatch<
    CreateTransactionalDomainParams,
    StripMcpOnly<z.infer<typeof createTransactionalDomainInputSchema>>
  >
>;
type _CreateTransactionalSender = AssertTrue<
  KeysMatch<
    CreateTransactionalSenderParams,
    StripMcpOnly<z.infer<typeof createTransactionalSenderInputSchema>>
  >
>;
type _UpdateOrganization = AssertTrue<
  KeysMatch<UpdateOrganizationParams, StripMcpOnly<z.infer<typeof updateOrganizationInputSchema>>>
>;
type _UpdateOrganizationAiSettings = AssertTrue<
  KeysMatch<
    UpdateOrganizationAiSettingsParams,
    StripMcpOnly<z.infer<typeof updateOrganizationAiSettingsInputSchema>>
  >
>;
type _UpdateTransactionalSender = AssertTrue<
  KeysMatch<
    UpdateTransactionalSenderParams,
    StripMcpOnly<z.infer<typeof updateTransactionalSenderInputSchema>>
  >
>;
type _CreateMailboxForwarding = AssertTrue<
  KeysMatch<
    CreateMailboxForwardingParams,
    StripMcpOnly<z.infer<typeof createMailboxForwardingInputSchema>>
  >
>;
type _UpdateMailbox = AssertTrue<
  KeysMatch<UpdateMailboxParams, StripMcpOnly<z.infer<typeof updateMailboxInputSchema>>>
>;
type _InjectSandboxInbound = AssertTrue<
  KeysMatch<
    InjectSandboxInboundParams,
    StripMcpOnlyKeepFolderId<z.infer<typeof injectSandboxInboundInputSchema>>
  >
>;
type _CreateMailboxFolder = AssertTrue<
  KeysMatch<CreateMailboxFolderParams, StripMcpOnly<z.infer<typeof createMailboxFolderInputSchema>>>
>;
type _UpdateMailboxFolder = AssertTrue<
  KeysMatch<UpdateMailboxFolderParams, StripMcpOnly<z.infer<typeof updateMailboxFolderInputSchema>>>
>;
type _ResetMailboxPassword = AssertTrue<
  KeysMatch<ResetMailboxPasswordParams, StripMcpOnly<z.infer<typeof resetPasswordInputSchema>>>
>;
type _UpdateAutoReply = AssertTrue<
  KeysMatch<UpdateAutoReplyParams, StripMcpOnly<z.infer<typeof autoReplyInputSchema>>>
>;
type _ListInboxMessages = AssertTrue<
  KeysMatch<
    ListInboxMessagesParams,
    StripMcpOnlyKeepFolderId<z.infer<typeof listMailboxInboxMessagesInputSchema>>
  >
>;
type _ListInboxThreads = AssertTrue<
  KeysMatch<
    ListInboxThreadsParams,
    StripMcpOnly<z.infer<typeof listMailboxInboxThreadsInputSchema>>
  >
>;
type _UpdateInboxMessage = AssertTrue<
  KeysMatch<UpdateInboxMessageParams, StripMcpOnly<z.infer<typeof updateInboxMessageInputSchema>>>
>;
type _MoveInboxMessage = AssertTrue<
  KeysMatch<MoveInboxMessageParams, StripMcpOnly<z.infer<typeof moveInboxMessageInputSchema>>>
>;
type _SendMessage = AssertTrue<
  KeysMatch<
    Omit<SendMessageParams, SendMessageSdkOnly>,
    StripMcpOnly<z.infer<typeof sendMessageInputSchema>>
  >
>;
type _ReplyToMessage = AssertTrue<
  KeysMatch<
    Omit<ReplyToMessageParams, ReplySdkOnly>,
    StripMcpOnly<z.infer<typeof replyToMessageInputSchema>>
  >
>;
type _ReplyToThread = AssertTrue<
  KeysMatch<
    Omit<ReplyToThreadParams, ReplySdkOnly>,
    StripMcpOnly<z.infer<typeof replyToThreadInputSchema>>
  >
>;
type _CreateNewsletter = AssertTrue<
  KeysMatch<CreateNewsletterParams, StripMcpOnly<z.infer<typeof createNewsletterInputSchema>>>
>;
type _CreateNewsletterFromChangelog = AssertTrue<
  KeysMatch<
    CreateNewsletterFromChangelogParams,
    StripMcpOnly<z.infer<typeof createNewsletterFromChangelogInputSchema>>
  >
>;
type _UpdateNewsletter = AssertTrue<
  KeysMatch<UpdateNewsletterParams, StripMcpOnly<z.infer<typeof updateNewsletterInputSchema>>>
>;
type _SendNewsletterTest = AssertTrue<
  KeysMatch<SendNewsletterTestParams, StripMcpOnly<z.infer<typeof sendNewsletterTestInputSchema>>>
>;
type _ScheduleNewsletter = AssertTrue<
  KeysMatch<ScheduleNewsletterParams, StripMcpOnly<z.infer<typeof scheduleNewsletterInputSchema>>>
>;
type _PreviewNewsletter = AssertTrue<
  KeysMatch<PreviewNewsletterParams, StripMcpOnly<z.infer<typeof previewNewsletterInputSchema>>>
>;
type _ListNewsletterRecipients = AssertTrue<
  KeysMatch<
    ListNewsletterRecipientsParams,
    StripMcpOnly<z.infer<typeof listNewsletterRecipientsInputSchema>>
  >
>;
type _ListSuppressions = AssertTrue<
  KeysMatch<ListSuppressionsParams, z.infer<typeof listSuppressionsInputSchema>>
>;
type _CreateWebhook = AssertTrue<
  KeysMatch<CreateWebhookParams, StripMcpOnly<z.infer<typeof createWebhookInputSchema>>>
>;
type _UpdateWebhook = AssertTrue<
  KeysMatch<UpdateWebhookParams, StripMcpOnly<z.infer<typeof updateWebhookInputSchema>>>
>;

type _CreateTemplate = AssertTrue<
  KeysMatch<CreateTemplateParams, StripMcpOnly<z.infer<typeof createTemplateInputSchema>>>
>;
type _UpdateTemplate = AssertTrue<
  KeysMatch<UpdateTemplateParams, StripMcpOnly<z.infer<typeof updateTemplateInputSchema>>>
>;
type _RenderTemplate = AssertTrue<
  KeysMatch<RenderTemplateParams, StripMcpOnly<z.infer<typeof previewTemplateInputSchema>>>
>;

type _CreateEventQueue = AssertTrue<
  KeysMatch<CreateEventQueueParams, StripMcpOnly<z.infer<typeof createEventQueueInputSchema>>>
>;

// Suppress unused-type warnings; the type aliases above are what enforce the
// assertion at compile time.
type _AllChecks = [
  _CreateEventQueue,
  _CreateAutomation,
  _UpdateAutomation,
  _TestAutomation,
  _UpdateAudienceFeed,
  _CreateBookingPage,
  _UpdateBookingPage,
  _CreateCalendarEvent,
  _UpdateCalendarEvent,
  _CreateDomain,
  _UpdateDomain,
  _SearchDomains,
  _CreateMailbox,
  _CreateMailboxAppPassword,
  _CreateMailboxForwarding,
  _CreateSmtpCredential,
  _CreateTransactionalDomain,
  _CreateTransactionalSender,
  _UpdateTransactionalSender,
  _UpdateOrganization,
  _UpdateOrganizationAiSettings,
  _UpdateMailbox,
  _InjectSandboxInbound,
  _CreateMailboxFolder,
  _UpdateMailboxFolder,
  _ResetMailboxPassword,
  _UpdateAutoReply,
  _ListInboxMessages,
  _ListInboxThreads,
  _UpdateInboxMessage,
  _MoveInboxMessage,
  _SendMessage,
  _ReplyToMessage,
  _ReplyToThread,
  _CreateNewsletter,
  _CreateNewsletterFromChangelog,
  _UpdateNewsletter,
  _SendNewsletterTest,
  _ScheduleNewsletter,
  _PreviewNewsletter,
  _ListNewsletterRecipients,
  _ListSuppressions,
  _CreateWebhook,
  _UpdateWebhook,
  _CreateTemplate,
  _UpdateTemplate,
  _RenderTemplate,
];

describe("SDK request params / MCP input schema alignment", () => {
  test("compile-time key match holds (see this file's type aliases)", () => {
    const checks: _AllChecks = [
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
    ];
    if (checks.length !== 47) throw new Error("alignment matrix size changed");
  });
});
