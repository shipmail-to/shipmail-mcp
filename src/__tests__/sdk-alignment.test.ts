// Compile-time drift check between the published `shipmail` SDK types and the
// MCP package's Zod output schemas. The MCP package validates upstream API
// responses with these schemas before forwarding to the LLM, so they must stay
// in sync with the SDK contract. The SDK is the source of truth.
//
// Two directions are checked:
// 1. Every SDK type field must exist in the matching MCP schema (no fields
//    silently stripped from the LLM when the SDK adds them).
// 2. Every MCP schema field must exist in the SDK type (no schema-only fields
//    that the SDK doesn't know about).
//
// If either direction fails, this file fails to typecheck. There are no
// runtime assertions — the existence of the test (and its place under bun
// test discovery) keeps it in CI.
import { describe, test } from "bun:test";
import type {
  Audience,
  AudienceFeed,
  Automation,
  AutomationTest,
  BookingLink,
  BookingPage,
  CalendarEvent,
  CalendarEventMutationResult,
  ConfirmationResend,
  CreatedMailboxAppPassword,
  CreatedSmtpCredential,
  Customer,
  CustomerField,
  DeliveryStatus,
  DnsSetupLink,
  Domain,
  DomainSearchResult,
  DomainVerificationResult,
  EventQueue,
  InboxDraft,
  InboxFullMessage,
  InboxMessage,
  InboxMessageAction,
  InboxMessages,
  InboxReplyDraft,
  InboxReplyDraftList,
  InboxReplyDraftWrite,
  InboxThread,
  Invitation,
  Mailbox,
  MailboxAppPassword,
  MailboxExport,
  MailboxFolder,
  MailboxFolders,
  MailboxForwarding,
  MailboxIdentities,
  MailboxIdentity,
  MailboxRules,
  Member,
  MemberMailboxAccess,
  Message,
  Newsletter,
  NewsletterAsset,
  NewsletterDomain,
  NewsletterOptOutLift,
  NewsletterOptOutSuppression,
  NewsletterPreflight,
  NewsletterPreflightItem,
  NewsletterPreview,
  NewsletterRecipient,
  NewsletterTestSend,
  NotMailableReason,
  OrganizationAccess,
  OrganizationAiSettings,
  OrganizationSettings,
  RenderedTemplate,
  ServiceLevel,
  SmtpCredential,
  Subscriber,
  Suppression,
  SuppressionRemoval,
  Template,
  TemplateVersion,
  TransactionalDnsRecord,
  TransactionalDomain,
  TransactionalSender,
  Webhook,
  WebhookDelivery,
  WebhookDeliveryDetail,
} from "shipmail";
import type { z } from "zod/v4";

import {
  audienceFeedSchema,
  audienceSchema,
  automationSchema,
  automationTestSchema,
  bookingLinkSchema,
  bookingPageSchema,
  calendarEventMutationSchema,
  calendarEventSchema,
  confirmationResendSchema,
  createdMailboxAppPasswordSchema,
  createdSmtpCredentialSchema,
  customerFieldSchema,
  customerSchema,
  deliveryStatusSchema,
  dnsSetupLinkSchema,
  domainSchema,
  domainSearchResultSchema,
  domainVerificationSchema,
  eventQueueSchema,
  inboxDraftSchema,
  inboxFullMessageSchema,
  inboxMessageActionSchema,
  inboxMessageSchema,
  inboxMessagesSchema,
  inboxReplyDraftListSchema,
  inboxReplyDraftSchema,
  inboxReplyDraftWriteSchema,
  inboxThreadSchema,
  invitationSchema,
  mailboxAppPasswordSchema,
  mailboxExportSchema,
  mailboxFolderSchema,
  mailboxFoldersSchema,
  mailboxForwardingSchema,
  mailboxIdentitiesSchema,
  mailboxIdentitySchema,
  mailboxRulesSchema,
  mailboxSchema,
  memberSchema,
  messageSchema,
  newsletterAssetSchema,
  newsletterDomainSchema,
  newsletterOptOutLiftSchema,
  newsletterOptoutSuppressionSchema,
  newsletterPreflightItemSchema,
  newsletterPreflightSchema,
  newsletterPreviewSchema,
  newsletterRecipientSchema,
  newsletterSchema,
  newsletterTestSendSchema,
  notMailableReasonSchema,
  organizationAccessSchema,
  organizationAiSettingsSchema,
  organizationSchema,
  renderedTemplateSchema,
  serviceLevelSchema,
  smtpCredentialSchema,
  subscriberSchema,
  suppressionRemovalSchema,
  suppressionSchema,
  templateSchema,
  templateVersionSchema,
  transactionalDnsRecordSchema,
  transactionalDomainSchema,
  transactionalSenderSchema,
  webhookDeliveryDetailSchema,
  webhookDeliverySchema,
  webhookSchema,
} from "../schemas.js";

// `[T] extends [never]` is true only when T is never; bare `T extends never`
// distributes over unions and gives misleading results. Force a non-never key
// to surface as a compile error in the consumer of `KeysMatch`.
type Keys<T> = keyof T;
type KeysMatch<A, B> = [Exclude<Keys<A>, Keys<B>>] extends [never]
  ? [Exclude<Keys<B>, Keys<A>>] extends [never]
    ? true
    : { error: "MCP schema has fields the SDK type does not"; extra: Exclude<Keys<B>, Keys<A>> }
  : { error: "SDK type has fields the MCP schema does not"; missing: Exclude<Keys<A>, Keys<B>> };
type ValuesMatch<A, B> = [A] extends [B]
  ? [B] extends [A]
    ? true
    : { error: "MCP schema is missing SDK values"; missing: Exclude<A, B> }
  : { error: "MCP schema has values the SDK type does not"; extra: Exclude<B, A> };

type AssertTrue<T extends true> = T;

// One assertion per (SDK type, MCP schema) pair. Adding a field on either
// side and forgetting to mirror it on the other will fail this typecheck.
type _DomainKeys = AssertTrue<KeysMatch<Domain, z.infer<typeof domainSchema>>>;
type _AudienceKeys = AssertTrue<KeysMatch<Audience, z.infer<typeof audienceSchema>>>;
type _AudienceFeedKeys = AssertTrue<KeysMatch<AudienceFeed, z.infer<typeof audienceFeedSchema>>>;
type _ConfirmationResendKeys = AssertTrue<
  KeysMatch<ConfirmationResend, z.infer<typeof confirmationResendSchema>>
>;
type _AutomationKeys = AssertTrue<KeysMatch<Automation, z.infer<typeof automationSchema>>>;
type _AutomationTestKeys = AssertTrue<
  KeysMatch<AutomationTest, z.infer<typeof automationTestSchema>>
>;
type _BookingLinkKeys = AssertTrue<KeysMatch<BookingLink, z.infer<typeof bookingLinkSchema>>>;
type _BookingPageKeys = AssertTrue<KeysMatch<BookingPage, z.infer<typeof bookingPageSchema>>>;
type _CalendarEventKeys = AssertTrue<KeysMatch<CalendarEvent, z.infer<typeof calendarEventSchema>>>;
type _CalendarEventMutationKeys = AssertTrue<
  KeysMatch<CalendarEventMutationResult, z.infer<typeof calendarEventMutationSchema>>
>;
type _MailboxKeys = AssertTrue<KeysMatch<Mailbox, z.infer<typeof mailboxSchema>>>;
type _MailboxAppPasswordKeys = AssertTrue<
  KeysMatch<MailboxAppPassword, z.infer<typeof mailboxAppPasswordSchema>>
>;
type _CreatedMailboxAppPasswordKeys = AssertTrue<
  KeysMatch<CreatedMailboxAppPassword, z.infer<typeof createdMailboxAppPasswordSchema>>
>;
type _SmtpCredentialKeys = AssertTrue<
  KeysMatch<SmtpCredential, z.infer<typeof smtpCredentialSchema>>
>;
type _CreatedSmtpCredentialKeys = AssertTrue<
  KeysMatch<CreatedSmtpCredential, z.infer<typeof createdSmtpCredentialSchema>>
>;
type _DnsSetupLinkKeys = AssertTrue<KeysMatch<DnsSetupLink, z.infer<typeof dnsSetupLinkSchema>>>;
type _TransactionalDomainKeys = AssertTrue<
  KeysMatch<TransactionalDomain, z.infer<typeof transactionalDomainSchema>>
>;
type _TransactionalDnsRecordKeys = AssertTrue<
  KeysMatch<TransactionalDnsRecord, z.infer<typeof transactionalDnsRecordSchema>>
>;
type _OrganizationAccessKeys = AssertTrue<
  KeysMatch<OrganizationAccess, z.infer<typeof organizationAccessSchema>>
>;
type _OrganizationKeys = AssertTrue<
  KeysMatch<OrganizationSettings, z.infer<typeof organizationSchema>>
>;
type _OrganizationAiSettingsKeys = AssertTrue<
  KeysMatch<OrganizationAiSettings, z.infer<typeof organizationAiSettingsSchema>>
>;
type _TransactionalSenderKeys = AssertTrue<
  KeysMatch<TransactionalSender, z.infer<typeof transactionalSenderSchema>>
>;
type _MailboxExportKeys = AssertTrue<KeysMatch<MailboxExport, z.infer<typeof mailboxExportSchema>>>;
type _MailboxFolderKeys = AssertTrue<KeysMatch<MailboxFolder, z.infer<typeof mailboxFolderSchema>>>;
type _MailboxFoldersKeys = AssertTrue<
  KeysMatch<MailboxFolders, z.infer<typeof mailboxFoldersSchema>>
>;
type _MailboxForwardingKeys = AssertTrue<
  KeysMatch<MailboxForwarding, z.infer<typeof mailboxForwardingSchema>>
>;
type _MailboxIdentityKeys = AssertTrue<
  KeysMatch<MailboxIdentity, z.infer<typeof mailboxIdentitySchema>>
>;
type _MailboxIdentitiesKeys = AssertTrue<
  KeysMatch<MailboxIdentities, z.infer<typeof mailboxIdentitiesSchema>>
>;
type _MailboxRulesKeys = AssertTrue<KeysMatch<MailboxRules, z.infer<typeof mailboxRulesSchema>>>;
type _InboxMessageKeys = AssertTrue<KeysMatch<InboxMessage, z.infer<typeof inboxMessageSchema>>>;
type _InboxMessageActionKeys = AssertTrue<
  KeysMatch<InboxMessageAction, z.infer<typeof inboxMessageActionSchema>>
>;
type _DeliveryStatusKeys = AssertTrue<
  KeysMatch<DeliveryStatus, z.infer<typeof deliveryStatusSchema>>
>;
type _InboxFullMessageKeys = AssertTrue<
  KeysMatch<InboxFullMessage, z.infer<typeof inboxFullMessageSchema>>
>;
type _InboxMessagesKeys = AssertTrue<KeysMatch<InboxMessages, z.infer<typeof inboxMessagesSchema>>>;
type _InboxThreadKeys = AssertTrue<KeysMatch<InboxThread, z.infer<typeof inboxThreadSchema>>>;
type _InboxDraftKeys = AssertTrue<KeysMatch<InboxDraft, z.infer<typeof inboxDraftSchema>>>;
type _InboxReplyDraftKeys = AssertTrue<
  KeysMatch<InboxReplyDraft, z.infer<typeof inboxReplyDraftSchema>>
>;
type _InboxReplyDraftWriteKeys = AssertTrue<
  KeysMatch<InboxReplyDraftWrite, z.infer<typeof inboxReplyDraftWriteSchema>>
>;
type _InboxReplyDraftListKeys = AssertTrue<
  KeysMatch<InboxReplyDraftList, z.infer<typeof inboxReplyDraftListSchema>>
>;
type _MessageKeys = AssertTrue<KeysMatch<Message, z.infer<typeof messageSchema>>>;
type _MemberKeys = AssertTrue<KeysMatch<Member, z.infer<typeof memberSchema>>>;
type _MemberRoleValues = AssertTrue<
  ValuesMatch<Member["role"], z.infer<typeof memberSchema>["role"]>
>;
type _MemberMailboxAccessKeys = AssertTrue<
  KeysMatch<MemberMailboxAccess, z.infer<typeof memberSchema>["mailbox_access"]>
>;
type _InvitationKeys = AssertTrue<KeysMatch<Invitation, z.infer<typeof invitationSchema>>>;
type _InvitationRoleValues = AssertTrue<
  ValuesMatch<Invitation["role"], z.infer<typeof invitationSchema>["role"]>
>;
type _MemberMailboxAccessScopeValues = AssertTrue<
  ValuesMatch<MemberMailboxAccess["scope"], z.infer<typeof memberSchema>["mailbox_access"]["scope"]>
>;
type _NewsletterDomainKeys = AssertTrue<
  KeysMatch<NewsletterDomain, z.infer<typeof newsletterDomainSchema>>
>;
type _NewsletterKeys = AssertTrue<KeysMatch<Newsletter, z.infer<typeof newsletterSchema>>>;
type _NewsletterAssetKeys = AssertTrue<
  KeysMatch<NewsletterAsset, z.infer<typeof newsletterAssetSchema>>
>;
type _NewsletterPreflightItemKeys = AssertTrue<
  KeysMatch<NewsletterPreflightItem, z.infer<typeof newsletterPreflightItemSchema>>
>;
type _NewsletterPreflightKeys = AssertTrue<
  KeysMatch<NewsletterPreflight, z.infer<typeof newsletterPreflightSchema>>
>;
type _NewsletterPreviewKeys = AssertTrue<
  KeysMatch<NewsletterPreview, z.infer<typeof newsletterPreviewSchema>>
>;
type _NewsletterTestSendKeys = AssertTrue<
  KeysMatch<NewsletterTestSend, z.infer<typeof newsletterTestSendSchema>>
>;
type _WebhookKeys = AssertTrue<KeysMatch<Webhook, z.infer<typeof webhookSchema>>>;
type _WebhookDeliveryKeys = AssertTrue<
  KeysMatch<WebhookDelivery, z.infer<typeof webhookDeliverySchema>>
>;
type _WebhookDeliveryDetailKeys = AssertTrue<
  KeysMatch<WebhookDeliveryDetail, z.infer<typeof webhookDeliveryDetailSchema>>
>;
type _CustomerKeys = AssertTrue<KeysMatch<Customer, z.infer<typeof customerSchema>>>;
type _ServiceLevelKeys = AssertTrue<KeysMatch<ServiceLevel, z.infer<typeof serviceLevelSchema>>>;
type _CustomerFieldKeys = AssertTrue<KeysMatch<CustomerField, z.infer<typeof customerFieldSchema>>>;
type _SuppressionKeys = AssertTrue<KeysMatch<Suppression, z.infer<typeof suppressionSchema>>>;
type _NewsletterOptOutLiftKeys = AssertTrue<
  KeysMatch<NewsletterOptOutLift, z.infer<typeof newsletterOptOutLiftSchema>>
>;
type _NewsletterOptOutSuppressionKeys = AssertTrue<
  KeysMatch<NewsletterOptOutSuppression, z.infer<typeof newsletterOptoutSuppressionSchema>>
>;
type _SuppressionRemovalKeys = AssertTrue<
  KeysMatch<SuppressionRemoval, z.infer<typeof suppressionRemovalSchema>>
>;
type _NewsletterRecipientKeys = AssertTrue<
  KeysMatch<NewsletterRecipient, z.infer<typeof newsletterRecipientSchema>>
>;
type _NotMailableReasonKeys = AssertTrue<
  KeysMatch<NotMailableReason, z.infer<typeof notMailableReasonSchema>>
>;
type _SubscriberKeys = AssertTrue<KeysMatch<Subscriber, z.infer<typeof subscriberSchema>>>;
type _TemplateKeys = AssertTrue<KeysMatch<Template, z.infer<typeof templateSchema>>>;
type _TemplateVersionKeys = AssertTrue<
  KeysMatch<TemplateVersion, z.infer<typeof templateVersionSchema>>
>;
type _RenderedTemplateKeys = AssertTrue<
  KeysMatch<RenderedTemplate, z.infer<typeof renderedTemplateSchema>>
>;
type _DomainSearchKeys = AssertTrue<
  KeysMatch<DomainSearchResult, z.infer<typeof domainSearchResultSchema>>
>;
type _DomainVerificationKeys = AssertTrue<
  KeysMatch<DomainVerificationResult, z.infer<typeof domainVerificationSchema>>
>;

type _EventQueueKeys = AssertTrue<KeysMatch<EventQueue, z.infer<typeof eventQueueSchema>>>;

// Suppress unused-type warnings; the existence of the type aliases above is
// what enforces the assertion at compile time.
type _AllChecks = [
  _EventQueueKeys,
  _AudienceKeys,
  _AudienceFeedKeys,
  _AutomationKeys,
  _DomainKeys,
  _BookingPageKeys,
  _CalendarEventKeys,
  _CalendarEventMutationKeys,
  _ConfirmationResendKeys,
  _MailboxKeys,
  _MailboxAppPasswordKeys,
  _CreatedMailboxAppPasswordKeys,
  _SmtpCredentialKeys,
  _CreatedSmtpCredentialKeys,
  _TransactionalDomainKeys,
  _TransactionalDnsRecordKeys,
  _TransactionalSenderKeys,
  _OrganizationAccessKeys,
  _OrganizationKeys,
  _OrganizationAiSettingsKeys,
  _MailboxExportKeys,
  _MailboxFolderKeys,
  _MailboxFoldersKeys,
  _MailboxForwardingKeys,
  _MailboxIdentityKeys,
  _MailboxIdentitiesKeys,
  _MailboxRulesKeys,
  _InboxMessageKeys,
  _InboxMessageActionKeys,
  _InboxFullMessageKeys,
  _DeliveryStatusKeys,
  _AutomationTestKeys,
  _InboxMessagesKeys,
  _InboxThreadKeys,
  _MessageKeys,
  _MemberKeys,
  _MemberRoleValues,
  _MemberMailboxAccessKeys,
  _MemberMailboxAccessScopeValues,
  _InvitationKeys,
  _InvitationRoleValues,
  _NewsletterDomainKeys,
  _NewsletterKeys,
  _NewsletterAssetKeys,
  _NewsletterPreflightItemKeys,
  _NewsletterPreflightKeys,
  _NewsletterPreviewKeys,
  _NewsletterTestSendKeys,
  _WebhookKeys,
  _WebhookDeliveryKeys,
  _WebhookDeliveryDetailKeys,
  _CustomerKeys,
  _ServiceLevelKeys,
  _CustomerFieldKeys,
  _SuppressionKeys,
  _NewsletterOptOutSuppressionKeys,
  _SuppressionRemovalKeys,
  _NewsletterRecipientKeys,
  _NotMailableReasonKeys,
  _SubscriberKeys,
  _TemplateKeys,
  _TemplateVersionKeys,
  _RenderedTemplateKeys,
  _DomainSearchKeys,
  _DomainVerificationKeys,
];

// Runtime no-op test so the suite reports the alignment file when CI lists
// suites and so the import side-effects (and the schema bodies) are exercised.
describe("SDK / MCP schema alignment", () => {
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
    if (checks.length !== 65) throw new Error("alignment matrix size changed");
  });
});
