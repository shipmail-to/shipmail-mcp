import { API_KEY_SCOPES, type ApiKeyScope, apiKeyScopesGrant } from "shipmail/api-key-scopes";

export const MCP_CAPABILITY_VERSION = "1.1.0";

export const MCP_PERMISSION_GROUP_NAMES = [
  "account_status",
  "automations",
  "mail_read",
  "security_review",
  "drafts",
  "compose_drafts",
  "mail_organize",
  "mail_delete",
  "send_mail",
  "calendar_read",
  "calendar_write",
  "booking_pages",
  "booking_appearance",
  "files",
  "forwarding",
  "mailbox_rules",
  "members",
  "team_admin",
  "organization_settings",
  "webhooks_read",
  "webhooks",
  "credentials",
  "mailbox_export",
  "domain_admin",
  "mailbox_admin",
  "newsletters",
  "audiences",
  "suppressions",
  "customers",
  "templates",
] as const;

export type McpPermissionGroupName = (typeof MCP_PERMISSION_GROUP_NAMES)[number];

export const MCP_MEMBER_PERMISSION_GROUP_NAMES = [
  "account_status",
  "mail_read",
  "security_review",
  "drafts",
  "compose_drafts",
  "mail_organize",
  "mail_delete",
  "mailbox_rules",
  "send_mail",
  "calendar_read",
  "calendar_write",
  "automations",
  "files",
] as const satisfies readonly McpPermissionGroupName[];

export type McpRole = "owner" | "member";
export type McpCapabilityEffect = "read" | "local_write" | "external_write" | "destructive";
export type McpRecipientControl = "none" | "server_derived" | "caller_supplied";
export type McpCapabilityDuration = "one_shot" | "scheduled" | "persistent" | "credential";
export type McpIdempotencyBehavior = "none" | "api_header" | "resource_key" | "forbidden";

export type McpPermissionGroup = {
  readonly name: McpPermissionGroupName;
  readonly label: string;
  readonly description: string;
  readonly scopes: readonly ApiKeyScope[];
  readonly persistent: boolean;
};

export const MCP_PERMISSION_GROUPS = [
  {
    name: "account_status",
    label: "Account status",
    description: "Check whether the Shipmail API is available.",
    scopes: [],
    persistent: false,
  },
  {
    name: "automations",
    label: "Automations",
    description:
      "Read and manage persistent assistant automations. One that replies or organizes mail also needs Send mail, Create drafts or Organize mail.",
    scopes: ["automations:read", "automations:write"],
    persistent: true,
  },
  {
    name: "mail_read",
    label: "Read mail",
    description: "Read mailboxes, messages, threads, folders, identities, and import status.",
    scopes: ["mailboxes:read", "messages:read", "threads:read"],
    persistent: false,
  },
  {
    name: "security_review",
    label: "Review held mail",
    description: "Inspect and release message snapshots held by API-agent security review.",
    scopes: ["mailboxes:read", "messages:read", "threads:read", "messages:review"],
    persistent: false,
  },
  {
    name: "drafts",
    label: "Create drafts",
    description: "Create reply drafts whose recipients are derived by Shipmail.",
    scopes: ["drafts:write"],
    persistent: false,
  },
  {
    name: "compose_drafts",
    label: "Compose drafts",
    description: "Save new messages to Drafts for review. Cannot send.",
    scopes: ["drafts:compose"],
    persistent: false,
  },
  {
    name: "mail_organize",
    label: "Organize mail",
    description:
      "Update message state, move messages, including to Trash, and manage custom folders.",
    scopes: ["messages:write"],
    persistent: false,
  },
  {
    name: "mail_delete",
    label: "Permanently delete mail",
    description: "Permanently delete messages already in Trash or Junk.",
    scopes: ["messages:delete"],
    persistent: false,
  },
  {
    name: "send_mail",
    label: "Send mail",
    description: "Send new messages and replies from the mailboxes this connection can access.",
    scopes: ["messages:send"],
    persistent: false,
  },
  {
    name: "calendar_read",
    label: "Read calendar",
    description: "Read calendar events and availability.",
    scopes: ["calendar:read"],
    persistent: false,
  },
  {
    name: "calendar_write",
    label: "Manage calendar",
    description: "Create, update, and delete calendar events.",
    scopes: ["calendar:write"],
    persistent: false,
  },
  {
    name: "booking_pages",
    label: "Booking pages",
    description: "Read and manage public booking pages.",
    scopes: ["booking_pages:read", "booking_pages:write"],
    persistent: true,
  },
  {
    name: "booking_appearance",
    label: "Booking appearance",
    description:
      "Read and change the booking accent, corners, Shipmail badge and the sites allowed to embed booking pages.",
    scopes: ["booking_settings:read", "booking_settings:write"],
    persistent: true,
  },
  {
    name: "files",
    label: "Drive",
    description:
      "List, upload, download, rename, move and trash files in the organization's Team space in Drive.",
    scopes: ["files:read", "files:write"],
    persistent: true,
  },
  {
    name: "forwarding",
    label: "Mailbox forwarding",
    description: "Read and manage persistent forwarding destinations.",
    scopes: ["mailbox_forwarding:read", "mailbox_forwarding:write"],
    persistent: true,
  },
  {
    name: "mailbox_rules",
    label: "Inbox rules",
    description: "Read and manage persistent server-side sorting, move, read, and star rules.",
    scopes: ["mailbox_rules:read", "mailbox_rules:write"],
    persistent: true,
  },
  {
    name: "members",
    label: "Team members",
    description: "Read organization members and pending invitations.",
    scopes: ["members:read"],
    persistent: false,
  },
  {
    name: "team_admin",
    label: "Invite and share",
    description: "Invite people, cancel invitations, and share or unshare mailboxes with members.",
    scopes: ["members:read", "members:write"],
    persistent: true,
  },
  {
    name: "organization_settings",
    label: "Organization settings",
    description:
      "Read the default timezone and AI settings, and change the timezone and whether AI models are on.",
    scopes: ["organization:read", "organization:write"],
    persistent: true,
  },
  {
    name: "webhooks_read",
    label: "Read webhooks",
    description: "Read webhook destinations, deliveries and event queues.",
    scopes: ["webhooks:read"],
    persistent: false,
  },
  {
    name: "webhooks",
    label: "Webhooks",
    description: "Read and manage persistent webhook destinations, deliveries and event queues.",
    scopes: ["webhooks:read", "webhooks:write"],
    persistent: true,
  },
  {
    name: "credentials",
    label: "Mailbox credentials",
    description: "List, create, and revoke mailbox app passwords and SMTP credentials.",
    scopes: ["mailbox_credentials:read", "mailbox_credentials:write"],
    persistent: true,
  },
  {
    name: "mailbox_export",
    label: "Mailbox export",
    description: "Create and retrieve mailbox content exports.",
    scopes: ["mailboxes:export"],
    persistent: true,
  },
  {
    name: "domain_admin",
    label: "Domain administration",
    description: "Read and manage domains and DNS verification.",
    scopes: ["domains:read", "domains:write"],
    persistent: true,
  },
  {
    name: "mailbox_admin",
    label: "Mailbox administration",
    description: "Create, change, suspend, import, and delete mailboxes and mailbox settings.",
    scopes: ["mailboxes:read", "mailboxes:write"],
    persistent: true,
  },
  {
    name: "newsletters",
    label: "Newsletters",
    description: "Read, create, test, schedule, and manage newsletter campaigns.",
    scopes: ["newsletters:read", "newsletters:write"],
    persistent: false,
  },
  {
    name: "audiences",
    label: "Audiences",
    description: "Read and manage newsletter audiences and subscribers.",
    scopes: ["audiences:read", "audiences:write"],
    persistent: false,
  },
  {
    name: "customers",
    label: "Customers",
    description: "Read and manage customers, their reply times, and their fields.",
    scopes: ["customers:read", "customers:write"],
    persistent: false,
  },
  {
    name: "suppressions",
    label: "Suppressions",
    description:
      "Add, check, list, and remove suppressed addresses. With a mailbox limit, only add one and check one address.",
    scopes: ["suppressions:read", "suppressions:write"],
    persistent: false,
  },
  {
    name: "templates",
    label: "Email templates",
    description:
      "Read, render, and manage transactional email templates. With a mailbox limit, only read and render them.",
    scopes: ["templates:read", "templates:write"],
    persistent: false,
  },
] as const satisfies readonly McpPermissionGroup[];

type CapabilityRow = readonly [
  toolName: string,
  operationId: string,
  requiredScope: ApiKeyScope | "public",
];

const CAPABILITY_ROWS = [
  ["shipmail_status", "getStatus", "public"],
  ["shipmail_search_docs", "searchDocs", "public"],
  ["shipmail_get_organization_access", "getOrganizationAccess", "public"],
  ["shipmail_get_organization", "getOrganization", "organization:read"],
  ["shipmail_update_organization", "updateOrganization", "organization:write"],
  ["shipmail_get_organization_ai_settings", "getOrganizationAiSettings", "organization:read"],
  [
    "shipmail_update_organization_ai_settings",
    "updateOrganizationAiSettings",
    "organization:write",
  ],
  ["shipmail_list_automations", "listAutomations", "automations:read"],
  ["shipmail_create_automation", "createAutomation", "automations:write"],
  ["shipmail_get_automation", "getAutomation", "automations:read"],
  ["shipmail_update_automation", "updateAutomation", "automations:write"],
  ["shipmail_run_automation", "runAutomation", "automations:write"],
  ["shipmail_test_automation", "testAutomation", "automations:read"],
  ["shipmail_create_domain", "createDomain", "domains:write"],
  ["shipmail_list_domains", "listDomains", "domains:read"],
  ["shipmail_get_domain", "getDomain", "domains:read"],
  ["shipmail_get_domain_dns_records", "getDomainDnsRecords", "domains:read"],
  ["shipmail_get_domain_health", "getDomainHealth", "domains:read"],
  ["shipmail_update_domain", "updateDomain", "domains:write"],
  ["shipmail_upload_domain_logo", "uploadDomainLogo", "domains:write"],
  ["shipmail_remove_domain_logo", "removeDomainLogo", "domains:write"],
  ["shipmail_delete_domain", "deleteDomain", "domains:write"],
  ["shipmail_verify_domain", "verifyDomain", "domains:write"],
  ["shipmail_create_dns_setup_link", "createDomainDnsSetupLink", "domains:write"],
  ["shipmail_search_domains", "searchDomains", "domains:read"],
  ["shipmail_list_transactional_domains", "listTransactionalDomains", "domains:read"],
  ["shipmail_create_transactional_domain", "createTransactionalDomain", "domains:write"],
  ["shipmail_get_transactional_domain", "getTransactionalDomain", "domains:read"],
  ["shipmail_verify_transactional_domain", "verifyTransactionalDomain", "domains:write"],
  ["shipmail_delete_transactional_domain", "deleteTransactionalDomain", "domains:write"],
  ["shipmail_create_mailbox", "createMailbox", "mailboxes:write"],
  ["shipmail_list_mailboxes", "listMailboxes", "mailboxes:read"],
  ["shipmail_get_mailbox", "getMailbox", "mailboxes:read"],
  ["shipmail_list_mailbox_app_passwords", "listMailboxAppPasswords", "mailbox_credentials:read"],
  ["shipmail_create_mailbox_app_password", "createMailboxAppPassword", "mailbox_credentials:write"],
  ["shipmail_revoke_mailbox_app_password", "revokeMailboxAppPassword", "mailbox_credentials:write"],
  ["shipmail_list_smtp_credentials", "listSmtpCredentials", "mailbox_credentials:read"],
  ["shipmail_create_smtp_credential", "createSmtpCredential", "mailbox_credentials:write"],
  ["shipmail_revoke_smtp_credential", "revokeSmtpCredential", "mailbox_credentials:write"],
  ["shipmail_list_transactional_senders", "listTransactionalSenders", "mailboxes:read"],
  ["shipmail_create_transactional_sender", "createTransactionalSender", "mailboxes:write"],
  ["shipmail_get_transactional_sender", "getTransactionalSender", "mailboxes:read"],
  ["shipmail_update_transactional_sender", "updateTransactionalSender", "mailboxes:write"],
  ["shipmail_suspend_mailbox", "suspendMailbox", "mailboxes:write"],
  ["shipmail_resume_mailbox", "resumeMailbox", "mailboxes:write"],
  ["shipmail_create_mailbox_export", "createMailboxExport", "mailboxes:export"],
  ["shipmail_get_mailbox_export", "getMailboxExport", "mailboxes:export"],
  ["shipmail_update_mailbox", "updateMailbox", "mailboxes:write"],
  ["shipmail_delete_mailbox", "deleteMailbox", "mailboxes:write"],
  ["shipmail_list_mailbox_folders", "listMailboxFolders", "mailboxes:read"],
  ["shipmail_create_mailbox_folder", "createMailboxFolder", "messages:write"],
  ["shipmail_update_mailbox_folder", "updateMailboxFolder", "messages:write"],
  ["shipmail_delete_mailbox_folder", "deleteMailboxFolder", "messages:write"],
  ["shipmail_list_mailbox_rules", "getMailboxRules", "mailbox_rules:read"],
  ["shipmail_get_mailbox_rule", "getMailboxRules", "mailbox_rules:read"],
  ["shipmail_create_mailbox_rule", "updateMailboxRules", "mailbox_rules:write"],
  ["shipmail_update_mailbox_rule", "updateMailboxRules", "mailbox_rules:write"],
  ["shipmail_delete_mailbox_rule", "updateMailboxRules", "mailbox_rules:write"],
  ["shipmail_list_mailbox_identities", "listMailboxIdentities", "mailboxes:read"],
  ["shipmail_list_mailbox_inbox_messages", "listMailboxInboxMessages", "messages:read"],
  ["shipmail_get_mailbox_inbox_message", "getMailboxInboxMessage", "messages:read"],
  [
    "shipmail_release_mailbox_inbox_message_security",
    "releaseMailboxInboxMessageSecurity",
    "messages:review",
  ],
  ["shipmail_read_mailbox_inbox_attachment", "downloadMailboxInboxAttachment", "messages:read"],
  ["shipmail_read_mailbox_inbox_message_raw", "downloadMailboxInboxMessageRaw", "messages:read"],
  ["shipmail_list_mailbox_inbox_threads", "listMailboxInboxThreads", "messages:read"],
  ["shipmail_get_mailbox_inbox_thread", "getMailboxInboxThread", "messages:read"],
  ["shipmail_update_inbox_thread_attention", "updateMailboxInboxThreadAttention", "messages:write"],
  ["shipmail_create_draft", "createMailboxInboxDraft", "drafts:compose"],
  ["shipmail_get_draft", "getMailboxInboxDraft", "drafts:compose"],
  ["shipmail_update_draft", "updateMailboxInboxDraft", "drafts:compose"],
  ["shipmail_delete_draft", "deleteMailboxInboxDraft", "drafts:compose"],
  ["shipmail_create_inbox_reply_draft", "createMailboxInboxReplyDraft", "drafts:write"],
  ["shipmail_list_inbox_reply_drafts", "listMailboxInboxReplyDrafts", "drafts:write"],
  ["shipmail_get_inbox_reply_draft", "getMailboxInboxReplyDraft", "drafts:write"],
  ["shipmail_update_inbox_reply_draft", "updateMailboxInboxReplyDraft", "drafts:write"],
  ["shipmail_delete_inbox_reply_draft", "deleteMailboxInboxReplyDraft", "drafts:write"],
  ["shipmail_send_inbox_reply_draft", "sendMailboxInboxReplyDraft", "messages:send"],
  ["shipmail_reply_to_inbox_message", "replyToMailboxInboxMessage", "messages:send"],
  ["shipmail_reply_to_inbox_thread", "replyToMailboxInboxThread", "messages:send"],
  ["shipmail_update_inbox_message", "updateMailboxInboxMessage", "messages:write"],
  ["shipmail_move_inbox_message", "moveMailboxInboxMessage", "messages:write"],
  ["shipmail_delete_inbox_message", "deleteMailboxInboxMessage", "messages:delete"],
  ["shipmail_list_mailbox_aliases", "listMailboxAliases", "mailboxes:read"],
  ["shipmail_create_mailbox_alias", "createMailboxAlias", "mailboxes:write"],
  ["shipmail_delete_mailbox_alias", "deleteMailboxAlias", "mailboxes:write"],
  ["shipmail_list_mailbox_forwarding", "listMailboxForwarding", "mailbox_forwarding:read"],
  ["shipmail_create_mailbox_forwarding", "createMailboxForwarding", "mailbox_forwarding:write"],
  ["shipmail_delete_mailbox_forwarding", "deleteMailboxForwarding", "mailbox_forwarding:write"],
  ["shipmail_reset_mailbox_password", "resetMailboxPassword", "mailbox_credentials:write"],
  ["shipmail_set_auto_reply", "updateAutoReply", "mailboxes:write"],
  ["shipmail_get_mailbox_delivery_routing", "getMailboxDeliveryRouting", "mailboxes:read"],
  ["shipmail_update_mailbox_delivery_routing", "updateMailboxDeliveryRouting", "mailboxes:write"],
  ["shipmail_create_mailbox_import", "createMailboxImport", "mailboxes:write"],
  ["shipmail_list_mailbox_imports", "listMailboxImports", "mailboxes:read"],
  ["shipmail_get_mailbox_import", "getMailboxImport", "mailboxes:read"],
  ["shipmail_cancel_mailbox_import", "cancelMailboxImport", "mailboxes:write"],
  ["shipmail_stop_import_sync", "stopMailboxImportSync", "mailboxes:write"],
  ["shipmail_resume_mailbox_import", "resumeMailboxImport", "mailboxes:write"],
  ["shipmail_restore_mailbox_import", "restoreMailboxImport", "mailboxes:write"],
  ["shipmail_undo_mailbox_import", "undoMailboxImport", "mailboxes:write"],
  ["shipmail_inject_sandbox_inbound", "injectSandboxInbound", "messages:write"],
  ["shipmail_list_messages", "listMessages", "messages:read"],
  ["shipmail_list_message_analytics", "listMessageAnalytics", "messages:read"],
  ["shipmail_compose_message_with_file", "prepareStagedAttachmentUpload", "messages:send"],
  ["shipmail_prepare_staged_attachment_upload", "prepareStagedAttachmentUpload", "messages:send"],
  ["shipmail_send_message", "sendMessage", "messages:send"],
  ["shipmail_send_message_batch", "sendMessageBatch", "messages:send"],
  ["shipmail_list_scheduled_messages", "listScheduledMessages", "messages:read"],
  ["shipmail_get_scheduled_message", "getScheduledMessage", "messages:read"],
  ["shipmail_update_scheduled_message", "updateScheduledMessage", "messages:send"],
  ["shipmail_cancel_scheduled_message", "cancelScheduledMessage", "messages:send"],
  ["shipmail_get_message", "getMessage", "messages:read"],
  ["shipmail_reply_to_message", "replyToMessage", "messages:send"],
  ["shipmail_respond_to_invitation", "respondToMessageInvitation", "calendar:write"],
  ["shipmail_list_threads", "listThreads", "threads:read"],
  ["shipmail_get_thread", "getThread", "threads:read"],
  ["shipmail_reply_to_thread", "replyToThread", "messages:send"],
  ["shipmail_create_reply_scan", "createReplyScan", "messages:write"],
  ["shipmail_get_reply_scan", "getReplyScan", "messages:read"],
  ["shipmail_list_reply_scan_results", "listReplyScanResults", "messages:read"],
  ["shipmail_list_members", "listMembers", "members:read"],
  ["shipmail_get_member", "getMember", "members:read"],
  ["shipmail_list_member_invitations", "listMemberInvitations", "members:read"],
  ["shipmail_invite_member", "createMemberInvitation", "members:write"],
  ["shipmail_cancel_member_invitation", "cancelMemberInvitation", "members:write"],
  ["shipmail_approve_member_invitation", "approveMemberInvitation", "members:write"],
  ["shipmail_reject_member_invitation", "rejectMemberInvitation", "members:write"],
  ["shipmail_grant_member_mailbox_access", "grantMemberMailboxAccess", "members:write"],
  ["shipmail_revoke_member_mailbox_access", "revokeMemberMailboxAccess", "members:write"],
  ["shipmail_create_webhook", "createWebhook", "webhooks:write"],
  ["shipmail_list_webhooks", "listWebhooks", "webhooks:read"],
  ["shipmail_get_webhook", "getWebhook", "webhooks:read"],
  ["shipmail_update_webhook", "updateWebhook", "webhooks:write"],
  ["shipmail_delete_webhook", "deleteWebhook", "webhooks:write"],
  ["shipmail_rotate_webhook_secret", "rotateWebhookSecret", "webhooks:write"],
  ["shipmail_test_webhook", "testWebhook", "webhooks:write"],
  ["shipmail_list_webhook_deliveries", "listWebhookDeliveries", "webhooks:read"],
  ["shipmail_get_webhook_delivery", "getWebhookDelivery", "webhooks:read"],
  ["shipmail_replay_webhook_delivery", "replayWebhookDelivery", "webhooks:write"],
  ["shipmail_create_event_queue", "createEventQueue", "webhooks:write"],
  ["shipmail_list_event_queues", "listEventQueues", "webhooks:read"],
  ["shipmail_get_event_queue", "getEventQueue", "webhooks:read"],
  ["shipmail_delete_event_queue", "deleteEventQueue", "webhooks:write"],
  ["shipmail_list_event_queue_events", "listEventQueueEvents", "webhooks:read"],
  ["shipmail_ack_event_queue_events", "ackEventQueueEvents", "webhooks:write"],
  ["shipmail_list_suppressions", "listSuppressions", "suppressions:read"],
  ["shipmail_add_suppression", "createSuppression", "suppressions:write"],
  ["shipmail_remove_suppression", "removeSuppression", "suppressions:write"],
  ["shipmail_remove_suppressions_batch", "removeSuppressionsBatch", "suppressions:write"],
  ["shipmail_resubscribe_newsletter_opt_out", "resubscribeNewsletterOptOut", "audiences:write"],
  ["shipmail_list_customers", "listCustomers", "customers:read"],
  ["shipmail_get_customer", "getCustomer", "customers:read"],
  ["shipmail_create_customer", "createCustomer", "customers:write"],
  ["shipmail_update_customer", "updateCustomer", "customers:write"],
  ["shipmail_delete_customer", "deleteCustomer", "customers:write"],
  ["shipmail_upsert_customer_by_external_id", "upsertCustomerByExternalId", "customers:write"],
  ["shipmail_list_service_levels", "listServiceLevels", "customers:read"],
  ["shipmail_list_customer_fields", "listCustomerFields", "customers:read"],
  ["shipmail_list_templates", "listTemplates", "templates:read"],
  ["shipmail_create_template", "createTemplate", "templates:write"],
  ["shipmail_get_template", "getTemplate", "templates:read"],
  ["shipmail_update_template", "updateTemplate", "templates:write"],
  ["shipmail_delete_template", "deleteTemplate", "templates:write"],
  ["shipmail_publish_template", "publishTemplate", "templates:write"],
  ["shipmail_preview_template", "renderTemplate", "templates:read"],
  ["shipmail_list_template_versions", "listTemplateVersions", "templates:read"],
  ["shipmail_get_template_version", "getTemplateVersion", "templates:read"],
  ["shipmail_restore_template_version", "restoreTemplateVersion", "templates:write"],
  ["shipmail_create_audience", "createAudience", "audiences:write"],
  ["shipmail_list_audiences", "listAudiences", "audiences:read"],
  ["shipmail_get_audience", "getAudience", "audiences:read"],
  ["shipmail_update_audience", "updateAudience", "audiences:write"],
  ["shipmail_delete_audience", "deleteAudience", "audiences:write"],
  ["shipmail_get_audience_design", "getAudienceDesign", "audiences:read"],
  ["shipmail_update_audience_design", "updateAudienceDesign", "audiences:write"],
  ["shipmail_publish_audience_design", "publishAudienceDesign", "audiences:write"],
  ["shipmail_preview_audience_design", "previewAudienceDesign", "audiences:read"],
  ["shipmail_get_audience_website", "getAudienceWebsite", "audiences:read"],
  ["shipmail_update_audience_website", "updateAudienceWebsite", "audiences:write"],
  ["shipmail_preview_audience_website", "previewAudienceWebsite", "audiences:read"],
  ["shipmail_publish_audience_website", "publishAudienceWebsite", "audiences:write"],
  ["shipmail_unpublish_audience_website", "unpublishAudienceWebsite", "audiences:write"],
  ["shipmail_set_audience_website_domain", "setAudienceWebsiteDomain", "audiences:write"],
  ["shipmail_check_audience_website_domain", "checkAudienceWebsiteDomain", "audiences:write"],
  ["shipmail_remove_audience_website_domain", "removeAudienceWebsiteDomain", "audiences:write"],
  ["shipmail_list_audience_authors", "listAudienceAuthors", "audiences:read"],
  ["shipmail_create_audience_author", "createAudienceAuthor", "audiences:write"],
  ["shipmail_update_audience_author", "updateAudienceAuthor", "audiences:write"],
  ["shipmail_delete_audience_author", "deleteAudienceAuthor", "audiences:write"],
  ["shipmail_get_audience_feed", "getAudienceFeed", "audiences:read"],
  ["shipmail_update_audience_feed", "updateAudienceFeed", "audiences:write"],
  ["shipmail_rotate_audience_feed", "rotateAudienceFeedToken", "audiences:write"],
  ["shipmail_revoke_audience_feed", "revokeAudienceFeedToken", "audiences:write"],
  ["shipmail_list_audience_segments", "listAudienceSegments", "audiences:read"],
  ["shipmail_create_audience_segment", "createAudienceSegment", "audiences:write"],
  ["shipmail_get_audience_segment", "getAudienceSegment", "audiences:read"],
  ["shipmail_update_audience_segment", "updateAudienceSegment", "audiences:write"],
  ["shipmail_delete_audience_segment", "deleteAudienceSegment", "audiences:write"],
  ["shipmail_add_subscriber", "addSubscriber", "audiences:write"],
  ["shipmail_add_subscribers_batch", "addSubscribersBatch", "audiences:write"],
  ["shipmail_list_subscribers", "listSubscribers", "audiences:read"],
  ["shipmail_get_subscriber", "getSubscriber", "audiences:read"],
  ["shipmail_get_subscriber_by_email", "getSubscriberByEmail", "audiences:read"],
  ["shipmail_update_subscriber", "updateSubscriber", "audiences:write"],
  ["shipmail_unsubscribe_subscriber", "unsubscribeSubscriber", "audiences:write"],
  ["shipmail_resubscribe_subscriber", "resubscribeSubscriber", "audiences:write"],
  ["shipmail_resend_subscriber_confirmation", "resendSubscriberConfirmation", "audiences:write"],
  ["shipmail_remove_subscriber", "removeSubscriber", "audiences:write"],
  ["shipmail_list_newsletter_domains", "listNewsletterDomains", "newsletters:read"],
  ["shipmail_get_newsletter_domain", "getNewsletterDomain", "newsletters:read"],
  ["shipmail_create_newsletter_domain", "createNewsletterDomain", "newsletters:write"],
  ["shipmail_verify_newsletter_domain", "verifyNewsletterDomain", "newsletters:write"],
  ["shipmail_delete_newsletter_domain", "deleteNewsletterDomain", "newsletters:write"],
  [
    "shipmail_list_newsletter_sender_identities",
    "listNewsletterSenderIdentities",
    "newsletters:read",
  ],
  ["shipmail_get_newsletter_sender_identity", "getNewsletterSenderIdentity", "newsletters:read"],
  [
    "shipmail_create_newsletter_sender_identity",
    "createNewsletterSenderIdentity",
    "newsletters:write",
  ],
  [
    "shipmail_update_newsletter_sender_identity",
    "updateNewsletterSenderIdentity",
    "newsletters:write",
  ],
  [
    "shipmail_delete_newsletter_sender_identity",
    "deleteNewsletterSenderIdentity",
    "newsletters:write",
  ],
  ["shipmail_create_newsletter", "createNewsletter", "newsletters:write"],
  [
    "shipmail_create_newsletter_from_changelog",
    "createNewsletterFromChangelog",
    "newsletters:write",
  ],
  ["shipmail_list_newsletters", "listNewsletters", "newsletters:read"],
  ["shipmail_get_newsletter", "getNewsletter", "newsletters:read"],
  ["shipmail_update_newsletter", "updateNewsletter", "newsletters:write"],
  ["shipmail_duplicate_newsletter", "duplicateNewsletter", "newsletters:write"],
  ["shipmail_list_newsletter_assets", "listNewsletterAssets", "newsletters:read"],
  [
    "shipmail_upload_newsletter_asset_with_file",
    "prepareNewsletterAssetUpload",
    "newsletters:write",
  ],
  ["shipmail_prepare_newsletter_asset_upload", "prepareNewsletterAssetUpload", "newsletters:write"],
  ["shipmail_register_newsletter_asset", "uploadNewsletterAsset", "newsletters:write"],
  ["shipmail_preview_newsletter", "previewNewsletter", "newsletters:read"],
  ["shipmail_preview_newsletter_images", "previewNewsletterImages", "newsletters:read"],
  ["shipmail_list_newsletter_starting_points", "listNewsletterStartingPoints", "newsletters:read"],
  ["shipmail_list_newsletter_recipients", "listNewsletterRecipients", "newsletters:read"],
  [
    "shipmail_get_newsletter_recipient_by_email",
    "getNewsletterRecipientByEmail",
    "newsletters:read",
  ],
  ["shipmail_run_newsletter_preflight", "runNewsletterPreflight", "newsletters:write"],
  ["shipmail_send_newsletter_test", "sendNewsletterTest", "newsletters:write"],
  ["shipmail_schedule_newsletter", "scheduleNewsletter", "newsletters:write"],
  ["shipmail_cancel_newsletter", "cancelNewsletter", "newsletters:write"],
  ["shipmail_resume_newsletter", "resumeNewsletter", "newsletters:write"],
  ["shipmail_list_newsletter_flows", "listNewsletterFlows", "newsletters:read"],
  ["shipmail_create_newsletter_flow", "createNewsletterFlow", "newsletters:write"],
  ["shipmail_get_newsletter_flow", "getNewsletterFlow", "newsletters:read"],
  ["shipmail_update_newsletter_flow", "updateNewsletterFlow", "newsletters:write"],
  ["shipmail_delete_newsletter_flow", "deleteNewsletterFlow", "newsletters:write"],
  ["shipmail_save_newsletter_flow_draft", "saveNewsletterFlowDraft", "newsletters:write"],
  ["shipmail_publish_newsletter_flow", "publishNewsletterFlow", "newsletters:write"],
  ["shipmail_resume_newsletter_flow", "resumeNewsletterFlow", "newsletters:write"],
  ["shipmail_create_newsletter_flow_email", "createNewsletterFlowEmail", "newsletters:write"],
  ["shipmail_update_newsletter_flow_email", "updateNewsletterFlowEmail", "newsletters:write"],
  ["shipmail_get_newsletter_flow_stats", "getNewsletterFlowStats", "newsletters:read"],
  ["shipmail_list_newsletter_flow_runs", "listNewsletterFlowRuns", "newsletters:read"],
  ["shipmail_start_newsletter_flow_runs", "startNewsletterFlowRuns", "newsletters:write"],
  ["shipmail_stop_newsletter_flow_run", "stopNewsletterFlowRun", "newsletters:write"],
  ["shipmail_get_welcome_sequence", "getWelcomeSequence", "newsletters:read"],
  ["shipmail_update_welcome_sequence", "updateWelcomeSequence", "newsletters:write"],
  ["shipmail_create_welcome_step", "createWelcomeStep", "newsletters:write"],
  ["shipmail_update_welcome_step", "updateWelcomeStep", "newsletters:write"],
  ["shipmail_delete_welcome_step", "deleteWelcomeStep", "newsletters:write"],
  ["shipmail_send_newsletter_to_more", "sendNewsletterToMore", "newsletters:write"],
  ["shipmail_list_calendars", "listCalendars", "calendar:read"],
  ["shipmail_list_calendar_events", "listCalendarEvents", "calendar:read"],
  ["shipmail_create_calendar_event", "createCalendarEvent", "calendar:write"],
  ["shipmail_get_calendar_event", "getCalendarEvent", "calendar:read"],
  ["shipmail_update_calendar_event", "updateCalendarEvent", "calendar:write"],
  ["shipmail_delete_calendar_event", "deleteCalendarEvent", "calendar:write"],
  ["shipmail_get_calendar_availability", "getCalendarAvailability", "calendar:read"],
  ["shipmail_get_booking_settings", "getBookingSettings", "booking_settings:read"],
  ["shipmail_update_booking_settings", "updateBookingSettings", "booking_settings:write"],
  ["shipmail_list_files", "listFiles", "files:read"],
  ["shipmail_get_file", "getFile", "files:read"],
  ["shipmail_get_file_download_url", "getFileDownload", "files:read"],
  ["shipmail_create_file_folder", "createFileFolder", "files:write"],
  ["shipmail_upload_file", "createFileUpload", "files:write"],
  ["shipmail_update_file", "updateFile", "files:write"],
  ["shipmail_trash_file", "trashFile", "files:write"],
  ["shipmail_list_bookings", "listBookings", "calendar:read"],
  ["shipmail_list_booking_pages", "listBookingPages", "booking_pages:read"],
  ["shipmail_create_booking_page", "createBookingPage", "booking_pages:write"],
  ["shipmail_duplicate_booking_page", "duplicateBookingPage", "booking_pages:write"],
  ["shipmail_get_booking_page", "getBookingPage", "booking_pages:read"],
  ["shipmail_get_booking_page_slots", "getBookingPageSlots", "calendar:read"],
  ["shipmail_update_booking_page", "updateBookingPage", "booking_pages:write"],
  ["shipmail_delete_booking_page", "deleteBookingPage", "booking_pages:write"],
  ["shipmail_list_booking_links", "listBookingLinks", "booking_pages:read"],
  ["shipmail_create_booking_link", "createBookingLink", "booking_pages:write"],
  ["shipmail_get_booking_link", "getBookingLink", "booking_pages:read"],
  ["shipmail_update_booking_link", "updateBookingLink", "booking_pages:write"],
  ["shipmail_revoke_booking_link", "revokeBookingLink", "booking_pages:write"],
] as const satisfies readonly CapabilityRow[];

export type McpToolName = (typeof CAPABILITY_ROWS)[number][0];

export type McpCapability = {
  readonly toolName: McpToolName;
  readonly operationId: string;
  readonly requiredScope: ApiKeyScope | "public";
  readonly conditionalScope?: { readonly scope: ApiKeyScope; readonly when: string };
  // Any of these also admits the tool, as `alternativeScopes` does on its REST route.
  readonly alternativeScopes: readonly ApiKeyScope[];
  // Any of these also admits the tool on a connection whose person chose permission groups.
  readonly alternativePermissionGroups: readonly McpPermissionGroupName[];
  readonly permissionGroup: McpPermissionGroupName;
  readonly allowedRoles: readonly McpRole[];
  readonly effect: McpCapabilityEffect;
  readonly recipientControl: McpRecipientControl;
  readonly duration: McpCapabilityDuration;
  readonly idempotency: McpIdempotencyBehavior;
  readonly annotations: {
    readonly readOnlyHint: boolean;
    readonly destructiveHint: boolean;
    readonly openWorldHint: boolean;
  };
  readonly auditAction: string | null;
  readonly transports: {
    readonly hostedOAuth: boolean;
    readonly directApiKeyHttp: boolean;
    readonly stdio: boolean;
  };
};

const MEMBER_GROUPS: ReadonlySet<McpPermissionGroupName> = new Set(
  MCP_MEMBER_PERMISSION_GROUP_NAMES,
);

const DESTRUCTIVE_PREFIXES = [
  "shipmail_delete_",
  "shipmail_remove_",
  "shipmail_revoke_",
  "shipmail_cancel_",
] as const;

// A write is classified by the most consequential input it accepts. A tool that changes,
// replaces, disables or redirects existing state is destructive: MCP clients may skip their
// confirmation for a write published with destructiveHint and openWorldHint both false.
const DESTRUCTIVE_TOOLS: ReadonlySet<McpToolName> = new Set<McpToolName>([
  "shipmail_stop_newsletter_flow_run",
  "shipmail_stop_import_sync",
  "shipmail_create_mailbox_app_password",
  "shipmail_create_smtp_credential",
  "shipmail_create_mailbox_export",
  "shipmail_rotate_webhook_secret",
  "shipmail_ack_event_queue_events",
  "shipmail_rotate_audience_feed",
  "shipmail_revoke_audience_feed",
  "shipmail_update_organization",
  "shipmail_update_organization_ai_settings",
  "shipmail_create_automation",
  "shipmail_update_automation",
  "shipmail_update_domain",
  "shipmail_upload_domain_logo",
  "shipmail_verify_domain",
  "shipmail_create_dns_setup_link",
  "shipmail_verify_transactional_domain",
  "shipmail_create_mailbox",
  "shipmail_create_transactional_sender",
  "shipmail_update_transactional_sender",
  "shipmail_suspend_mailbox",
  "shipmail_resume_mailbox",
  "shipmail_update_mailbox",
  "shipmail_update_mailbox_folder",
  "shipmail_create_mailbox_rule",
  "shipmail_update_mailbox_rule",
  "shipmail_release_mailbox_inbox_message_security",
  "shipmail_update_inbox_thread_attention",
  "shipmail_update_draft",
  "shipmail_update_inbox_reply_draft",
  "shipmail_update_inbox_message",
  "shipmail_move_inbox_message",
  "shipmail_create_mailbox_alias",
  "shipmail_reset_mailbox_password",
  "shipmail_set_auto_reply",
  "shipmail_update_mailbox_delivery_routing",
  "shipmail_create_mailbox_import",
  "shipmail_resume_mailbox_import",
  "shipmail_restore_mailbox_import",
  "shipmail_undo_mailbox_import",
  "shipmail_approve_member_invitation",
  "shipmail_reject_member_invitation",
  "shipmail_grant_member_mailbox_access",
  "shipmail_add_suppression",
  "shipmail_resubscribe_newsletter_opt_out",
  "shipmail_create_customer",
  "shipmail_update_customer",
  "shipmail_upsert_customer_by_external_id",
  "shipmail_update_template",
  "shipmail_publish_template",
  "shipmail_restore_template_version",
  "shipmail_update_audience",
  "shipmail_update_audience_design",
  "shipmail_update_audience_website",
  "shipmail_publish_audience_website",
  "shipmail_unpublish_audience_website",
  "shipmail_set_audience_website_domain",
  "shipmail_check_audience_website_domain",
  "shipmail_update_audience_author",
  "shipmail_update_audience_feed",
  "shipmail_update_audience_segment",
  "shipmail_add_subscriber",
  "shipmail_add_subscribers_batch",
  "shipmail_update_subscriber",
  "shipmail_unsubscribe_subscriber",
  "shipmail_resubscribe_subscriber",
  "shipmail_verify_newsletter_domain",
  "shipmail_create_newsletter_sender_identity",
  "shipmail_update_newsletter_sender_identity",
  "shipmail_update_newsletter",
  "shipmail_run_newsletter_preflight",
  "shipmail_resume_newsletter",
  "shipmail_save_newsletter_flow_draft",
  "shipmail_update_booking_settings",
  "shipmail_update_booking_page",
  "shipmail_update_booking_link",
  "shipmail_update_file",
  "shipmail_trash_file",
]);

// Reviewed writes that only add state inside Shipmail. A write in no list fails at load time,
// so a new tool is never published as harmless by default.
const LOCAL_WRITE_TOOLS: ReadonlySet<McpToolName> = new Set<McpToolName>([
  "shipmail_run_automation",
  "shipmail_create_domain",
  "shipmail_create_transactional_domain",
  "shipmail_create_mailbox_folder",
  "shipmail_create_draft",
  "shipmail_create_inbox_reply_draft",
  "shipmail_inject_sandbox_inbound",
  "shipmail_prepare_staged_attachment_upload",
  "shipmail_create_reply_scan",
  "shipmail_create_event_queue",
  "shipmail_create_audience",
  "shipmail_create_audience_segment",
  "shipmail_create_audience_author",
  "shipmail_create_template",
  "shipmail_create_newsletter_domain",
  "shipmail_create_newsletter",
  "shipmail_create_newsletter_from_changelog",
  "shipmail_duplicate_newsletter",
  "shipmail_prepare_newsletter_asset_upload",
  "shipmail_register_newsletter_asset",
  "shipmail_create_newsletter_flow",
  "shipmail_create_newsletter_flow_email",
  "shipmail_create_booking_page",
  "shipmail_duplicate_booking_page",
  "shipmail_create_booking_link",
  "shipmail_create_file_folder",
  "shipmail_upload_file",
]);

// Writes that reach outside Shipmail without naming a recipient: DNS and SES identities, public
// pages and feeds, IMAP providers, auto-replies, rule forwards and webhooks, notification emails,
// or welcome emails to new subscribers.
const OPEN_WORLD_WRITE_TOOLS: ReadonlySet<McpToolName> = new Set<McpToolName>([
  "shipmail_delete_domain",
  "shipmail_remove_domain_logo",
  "shipmail_delete_transactional_domain",
  "shipmail_delete_newsletter_domain",
  "shipmail_delete_mailbox_rule",
  "shipmail_approve_member_invitation",
  "shipmail_reject_member_invitation",
  "shipmail_delete_audience",
  "shipmail_unsubscribe_subscriber",
  "shipmail_rotate_audience_feed",
  "shipmail_revoke_audience_feed",
  "shipmail_update_newsletter",
  "shipmail_delete_calendar_event",
  "shipmail_delete_booking_page",
  "shipmail_revoke_booking_link",
  "shipmail_create_automation",
  "shipmail_update_automation",
  "shipmail_create_domain",
  "shipmail_update_domain",
  "shipmail_upload_domain_logo",
  "shipmail_verify_domain",
  "shipmail_create_dns_setup_link",
  "shipmail_create_transactional_domain",
  "shipmail_verify_transactional_domain",
  "shipmail_create_mailbox_rule",
  "shipmail_update_mailbox_rule",
  "shipmail_release_mailbox_inbox_message_security",
  "shipmail_set_auto_reply",
  "shipmail_create_mailbox_import",
  "shipmail_resume_mailbox_import",
  "shipmail_inject_sandbox_inbound",
  "shipmail_create_audience",
  "shipmail_update_audience",
  "shipmail_update_audience_website",
  "shipmail_publish_audience_website",
  "shipmail_unpublish_audience_website",
  "shipmail_set_audience_website_domain",
  "shipmail_check_audience_website_domain",
  "shipmail_update_audience_author",
  "shipmail_remove_audience_website_domain",
  "shipmail_delete_audience_author",
  "shipmail_update_audience_feed",
  "shipmail_add_subscriber",
  "shipmail_add_subscribers_batch",
  "shipmail_resubscribe_subscriber",
  "shipmail_create_newsletter_domain",
  "shipmail_verify_newsletter_domain",
  "shipmail_resume_newsletter",
  "shipmail_update_booking_settings",
  "shipmail_create_booking_page",
  "shipmail_duplicate_booking_page",
  "shipmail_update_booking_page",
  "shipmail_create_booking_link",
  "shipmail_update_booking_link",
]);

const EXTERNAL_WRITE_TOOLS: ReadonlySet<McpToolName> = new Set<McpToolName>([
  "shipmail_send_message",
  "shipmail_send_message_batch",
  "shipmail_respond_to_invitation",
  "shipmail_send_inbox_reply_draft",
  "shipmail_reply_to_inbox_message",
  "shipmail_reply_to_inbox_thread",
  "shipmail_reply_to_message",
  "shipmail_reply_to_thread",
  "shipmail_create_mailbox_forwarding",
  "shipmail_create_webhook",
  "shipmail_update_webhook",
  "shipmail_test_webhook",
  "shipmail_replay_webhook_delivery",
  "shipmail_send_newsletter_test",
  "shipmail_invite_member",
  "shipmail_schedule_newsletter",
  "shipmail_publish_audience_design",
  "shipmail_update_newsletter_flow",
  "shipmail_publish_newsletter_flow",
  "shipmail_resume_newsletter_flow",
  "shipmail_update_newsletter_flow_email",
  "shipmail_start_newsletter_flow_runs",
  "shipmail_update_welcome_sequence",
  "shipmail_create_welcome_step",
  "shipmail_update_welcome_step",
  "shipmail_send_newsletter_to_more",
  "shipmail_resend_subscriber_confirmation",
  "shipmail_create_calendar_event",
  "shipmail_update_calendar_event",
  "shipmail_update_scheduled_message",
]);

const SERVER_DERIVED_RECIPIENT_TOOLS: ReadonlySet<McpToolName> = new Set<McpToolName>([
  "shipmail_update_newsletter_flow",
  "shipmail_publish_newsletter_flow",
  "shipmail_resume_newsletter_flow",
  "shipmail_update_newsletter_flow_email",
  "shipmail_respond_to_invitation",
  "shipmail_send_inbox_reply_draft",
  "shipmail_reply_to_inbox_message",
  "shipmail_reply_to_inbox_thread",
  "shipmail_reply_to_message",
  "shipmail_reply_to_thread",
]);

const CALLER_SUPPLIED_RECIPIENT_TOOLS: ReadonlySet<McpToolName> = new Set<McpToolName>([
  "shipmail_start_newsletter_flow_runs",
  "shipmail_send_message",
  "shipmail_send_message_batch",
  "shipmail_create_draft",
  "shipmail_update_draft",
  "shipmail_create_mailbox_forwarding",
  "shipmail_create_webhook",
  "shipmail_update_webhook",
  "shipmail_send_newsletter_test",
  "shipmail_invite_member",
  "shipmail_create_calendar_event",
  "shipmail_update_calendar_event",
  "shipmail_update_scheduled_message",
]);

const OPEN_WORLD_READ_SCOPES: ReadonlySet<ApiKeyScope> = new Set([
  "messages:read",
  "threads:read",
  "webhooks:read",
]);

function permissionGroupFor(
  toolName: McpToolName,
  requiredScope: ApiKeyScope | "public",
): McpPermissionGroupName {
  if (requiredScope === "public") return "account_status";
  if (requiredScope.startsWith("domains:")) return "domain_admin";
  if (requiredScope.startsWith("mailbox_credentials:")) return "credentials";
  if (requiredScope.startsWith("mailbox_forwarding:")) return "forwarding";
  if (requiredScope.startsWith("mailbox_rules:")) return "mailbox_rules";
  if (requiredScope === "mailboxes:export") return "mailbox_export";
  if (requiredScope === "drafts:write") return "drafts";
  if (requiredScope === "drafts:compose") return "compose_drafts";
  if (requiredScope === "messages:send") return "send_mail";
  if (requiredScope === "messages:write") return "mail_organize";
  if (requiredScope === "messages:delete") return "mail_delete";
  if (requiredScope === "messages:review") return "security_review";
  if (requiredScope === "messages:read" || requiredScope === "threads:read") return "mail_read";
  if (requiredScope === "calendar:read") return "calendar_read";
  if (requiredScope === "calendar:write") return "calendar_write";
  if (requiredScope.startsWith("booking_pages:")) return "booking_pages";
  if (requiredScope.startsWith("automations:")) return "automations";
  if (requiredScope === "members:write") return "team_admin";
  if (requiredScope.startsWith("members:")) return "members";
  if (requiredScope.startsWith("organization:")) return "organization_settings";
  if (requiredScope.startsWith("booking_settings:")) return "booking_appearance";
  if (requiredScope.startsWith("files:")) return "files";
  if (requiredScope === "webhooks:write") return "webhooks";
  if (requiredScope.startsWith("webhooks:")) return "webhooks_read";
  if (requiredScope.startsWith("newsletters:")) return "newsletters";
  if (requiredScope.startsWith("audiences:")) return "audiences";
  if (requiredScope.startsWith("customers:")) return "customers";
  if (requiredScope.startsWith("suppressions:")) return "suppressions";
  if (requiredScope.startsWith("templates:")) return "templates";
  if (requiredScope === "mailboxes:read") {
    return toolName.includes("_import") || toolName.includes("transactional_sender")
      ? "mailbox_admin"
      : "mail_read";
  }
  return "mailbox_admin";
}

function effectFor(toolName: McpToolName): McpCapabilityEffect {
  if (
    toolName === "shipmail_status" ||
    toolName === "shipmail_test_automation" ||
    toolName === "shipmail_compose_message_with_file" ||
    toolName === "shipmail_upload_newsletter_asset_with_file" ||
    toolName.startsWith("shipmail_list_") ||
    toolName.startsWith("shipmail_get_") ||
    toolName.startsWith("shipmail_read_") ||
    toolName.startsWith("shipmail_search_") ||
    toolName.startsWith("shipmail_preview_")
  ) {
    return "read";
  }
  if (DESTRUCTIVE_TOOLS.has(toolName)) return "destructive";
  if (EXTERNAL_WRITE_TOOLS.has(toolName)) return "external_write";
  if (DESTRUCTIVE_PREFIXES.some((prefix) => toolName.startsWith(prefix))) return "destructive";
  if (LOCAL_WRITE_TOOLS.has(toolName)) return "local_write";
  throw new Error(`${toolName} has no reviewed write classification in capabilities.ts`);
}

function recipientControlFor(toolName: McpToolName): McpRecipientControl {
  if (SERVER_DERIVED_RECIPIENT_TOOLS.has(toolName)) return "server_derived";
  if (CALLER_SUPPLIED_RECIPIENT_TOOLS.has(toolName)) return "caller_supplied";
  return "none";
}

function durationFor(toolName: McpToolName): McpCapabilityDuration {
  if (toolName === "shipmail_run_automation") return "one_shot";
  if (
    toolName.includes("app_password") ||
    toolName.includes("smtp_credential") ||
    toolName === "shipmail_rotate_webhook_secret"
  ) {
    return "credential";
  }
  if (
    toolName.includes("forwarding") ||
    toolName.includes("mailbox_rule") ||
    toolName.includes("webhook") ||
    toolName.includes("event_queue") ||
    toolName.includes("booking_page") ||
    toolName.includes("booking_settings") ||
    toolName.includes("booking_link") ||
    toolName.includes("automation") ||
    (toolName.includes("newsletter_flow") && !toolName.includes("_run"))
  ) {
    return "persistent";
  }
  if (
    toolName === "shipmail_send_message" ||
    toolName === "shipmail_send_message_batch" ||
    toolName.includes("schedule_") ||
    toolName.includes("scheduled_message")
  ) {
    return "scheduled";
  }
  return "one_shot";
}

function idempotencyFor(
  toolName: McpToolName,
  effect: McpCapabilityEffect,
): McpIdempotencyBehavior {
  if (effect === "read") return "none";
  if (
    toolName === "shipmail_create_mailbox_app_password" ||
    toolName === "shipmail_create_smtp_credential" ||
    toolName === "shipmail_create_dns_setup_link" ||
    toolName === "shipmail_prepare_newsletter_asset_upload" ||
    toolName === "shipmail_prepare_staged_attachment_upload"
  ) {
    return "forbidden";
  }
  if (
    DESTRUCTIVE_PREFIXES.some((prefix) => toolName.startsWith(prefix)) ||
    toolName === "shipmail_ack_event_queue_events" ||
    toolName === "shipmail_stop_newsletter_flow_run" ||
    toolName.startsWith("shipmail_suspend_") ||
    toolName.startsWith("shipmail_resume_")
  ) {
    return "resource_key";
  }
  return "api_header";
}

const ALTERNATIVE_SCOPES: Readonly<Partial<Record<McpToolName, readonly ApiKeyScope[]>>> = {
  shipmail_send_inbox_reply_draft: ["drafts:send"],
  // The scope of a newsletter domain. The API checks the scope for the kind of domain in the id.
  shipmail_create_dns_setup_link: ["newsletters:write"],
  shipmail_create_newsletter: ["newsletters:draft"],
  shipmail_create_newsletter_from_changelog: ["newsletters:draft"],
  shipmail_update_newsletter: ["newsletters:draft"],
  shipmail_duplicate_newsletter: ["newsletters:draft"],
  shipmail_upload_newsletter_asset_with_file: ["newsletters:draft"],
  shipmail_prepare_newsletter_asset_upload: ["newsletters:draft"],
  shipmail_register_newsletter_asset: ["newsletters:draft"],
  shipmail_run_newsletter_preflight: ["newsletters:draft"],
  shipmail_send_newsletter_test: ["newsletters:draft"],
  shipmail_prepare_staged_attachment_upload: ["drafts:write", "drafts:compose"],
};

const ALTERNATIVE_PERMISSION_GROUPS: Readonly<
  Partial<Record<McpToolName, readonly McpPermissionGroupName[]>>
> = {
  shipmail_prepare_staged_attachment_upload: ["drafts", "compose_drafts"],
  shipmail_create_dns_setup_link: ["newsletters"],
};

const FLOW_FIELD_SCOPE_CONDITIONS: Readonly<Partial<Record<McpToolName, string>>> = {
  shipmail_update_newsletter_flow: "turning it on with a set_field step in a runnable version",
  shipmail_save_newsletter_flow_draft: "the graph has a set_field step",
  shipmail_publish_newsletter_flow: "the draft has a set_field step",
  shipmail_resume_newsletter_flow: "a runnable version has a set_field step",
  shipmail_start_newsletter_flow_runs: "the published version has a set_field step",
  shipmail_update_welcome_sequence:
    "turning on a converted flow with a set_field step in a runnable version",
};

function defineCapability(row: (typeof CAPABILITY_ROWS)[number]): McpCapability {
  const [toolName, operationId, requiredScope] = row;
  const permissionGroup = permissionGroupFor(toolName, requiredScope);
  const effect = effectFor(toolName);
  const recipientControl = recipientControlFor(toolName);
  const fieldScopeCondition = FLOW_FIELD_SCOPE_CONDITIONS[toolName];
  const openWorldHint =
    effect === "external_write" ||
    OPEN_WORLD_WRITE_TOOLS.has(toolName) ||
    recipientControl !== "none" ||
    (requiredScope !== "public" && OPEN_WORLD_READ_SCOPES.has(requiredScope));

  return {
    toolName,
    operationId,
    requiredScope,
    ...(fieldScopeCondition
      ? { conditionalScope: { scope: "audiences:write", when: fieldScopeCondition } }
      : {}),
    alternativeScopes: ALTERNATIVE_SCOPES[toolName] ?? [],
    // A connection granted Webhooks before Read webhooks existed keeps its read tools.
    alternativePermissionGroups:
      ALTERNATIVE_PERMISSION_GROUPS[toolName] ??
      (permissionGroup === "webhooks_read" ? ["webhooks"] : []),
    permissionGroup,
    allowedRoles: MEMBER_GROUPS.has(permissionGroup) ? ["owner", "member"] : ["owner"],
    effect,
    recipientControl,
    duration: durationFor(toolName),
    idempotency: idempotencyFor(toolName, effect),
    annotations: {
      readOnlyHint: effect === "read",
      destructiveHint: effect === "external_write" || effect === "destructive",
      openWorldHint,
    },
    auditAction: effect === "read" ? null : "api.mutation",
    transports: {
      hostedOAuth: true,
      directApiKeyHttp: true,
      stdio:
        toolName !== "shipmail_compose_message_with_file" &&
        toolName !== "shipmail_upload_newsletter_asset_with_file",
    },
  };
}

export const MCP_CAPABILITIES: readonly McpCapability[] = CAPABILITY_ROWS.map(defineCapability);

export const MCP_TOOL_NAMES: readonly McpToolName[] = CAPABILITY_ROWS.map(([toolName]) => toolName);

export const MCP_HOSTED_OAUTH_PERMISSION_GROUP_NAMES: readonly McpPermissionGroupName[] =
  MCP_PERMISSION_GROUPS.filter((group) =>
    MCP_CAPABILITIES.some(
      (capability) =>
        capability.permissionGroup === group.name && capability.transports.hostedOAuth,
    ),
  ).map((group) => group.name);

export function getMcpCapability(toolName: string): McpCapability | undefined {
  return MCP_CAPABILITIES.find((capability) => capability.toolName === toolName);
}

export function getAllowedMcpToolNames(
  grantedScopes: readonly string[],
  transport: keyof McpCapability["transports"],
): ReadonlySet<McpToolName> {
  return new Set(
    MCP_CAPABILITIES.filter(
      (capability) =>
        capability.transports[transport] &&
        (apiKeyScopesGrant(grantedScopes, capability.requiredScope) ||
          capability.alternativeScopes.some((scope) => apiKeyScopesGrant(grantedScopes, scope))),
    ).map((capability) => capability.toolName),
  );
}

export function permissionGroupsToScopes(
  groupNames: readonly McpPermissionGroupName[],
): readonly ApiKeyScope[] {
  const scopes = new Set<ApiKeyScope>();
  for (const group of MCP_PERMISSION_GROUPS) {
    if (!groupNames.includes(group.name)) continue;
    for (const scope of group.scopes) scopes.add(scope);
  }
  return API_KEY_SCOPES.filter((scope) => scope !== "*" && scopes.has(scope));
}
