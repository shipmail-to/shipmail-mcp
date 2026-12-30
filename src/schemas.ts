import type { NewsletterBlock } from "shipmail";
import {
  BOOKING_PAGE_FOLLOW_UP_MINUTES,
  BOOKING_PAGE_QUESTION_TYPES,
  BOOKING_PAGE_REMINDER_MINUTES,
  CONFERENCING_PROVIDER_IDS,
  DOMAIN_STATUSES,
  INBOX_THREAD_ATTENTION_STATES,
  MAX_MESSAGE_BATCH_SIZE,
  MESSAGE_SOURCES,
  MESSAGE_STATUSES,
  NEWSLETTER_RECIPIENT_REASONS,
  NEWSLETTER_RECIPIENT_STATUSES,
  WEBHOOK_DELIVERY_EVENT_TYPES,
  WEBHOOK_DELIVERY_STATUSES,
  WEBHOOK_EVENT_TYPES,
} from "shipmail";
import { z } from "zod/v4";

import { bookingAnswerSchema, bookingReminderOffsetsSchema } from "./booking-contract.js";
import {
  NEWSLETTER_STARTING_POINT_KINDS,
  newsletterAuthorCreateSchema,
  newsletterAuthorSchema,
  newsletterAuthorUpdateSchema,
  newsletterDesignPreviewResultSchema,
  newsletterDesignPreviewSchema,
  newsletterDesignPublishSchema,
  newsletterDesignSchema,
  newsletterDesignStateSchema,
  newsletterPreviewImageSchema,
  newsletterPreviewImagesSchema,
  newsletterStartingPointSchema,
  newsletterWebsiteDomainSchema,
  newsletterWebsitePreviewResultSchema,
  newsletterWebsiteSchema,
  newsletterWebsiteUpdateSchema,
} from "./newsletter-design-contract.js";
import { PUBLISH_SUMMARY } from "./published-schema.js";
import { isPublicHttpsUrl } from "./url-policy.js";

// A value set the server owns and adds to: suppression reasons and sources, recipient statuses
// and reasons, webhook events. Output schemas accept a value this build does not know yet, so a
// new one never fails a tool call; input schemas keep z.enum and refuse it.
function serverEnum<const T extends readonly [string, ...string[]]>(values: T) {
  return z.union([z.enum(values), z.string()]);
}

const ID_REGEX = /^[A-Za-z0-9_-]{1,100}$/;
// API spec accepts printable ASCII 1-255 (`Idempotency-Key` header). Mirror it.
const IDEMPOTENCY_REGEX = /^[\x20-\x7E]{1,255}$/;
const EMAIL_MAX_LENGTH = 254;
const RECIPIENT_NAME_MAX = 120;
// Reject ASCII control chars and DEL on inputs that later flow back to the LLM.
// eslint-disable-next-line no-control-regex
const NO_CONTROL_CHARS = /^[^\x00-\x1F\x7F]*$/;
// Hostname-style domain: labels of [a-z0-9-] separated by dots, each label
// 1-63 chars and not starting/ending with hyphen. Tightens the previous bare
// `z.string().min(1).max(253)` so prompt-injection bytes cannot pass.
const DOMAIN_NAME_REGEX =
  /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i;
// Cursor tokens are opaque base64-ish. The server caps signed cursors at 8 KiB;
// mirror that bound while restricting the character set to prevent injection.
const CURSOR_REGEX = /^[A-Za-z0-9_\-=.+/]+$/;
// SUPPRESSION_REASONS and SUPPRESSION_SCOPES are not exported by the SDK; mirror the OpenAPI
// enums here.
const SUPPRESSION_REASONS = ["hard_bounce", "complaint", "manual", "soft_bounce"] as const;
// The list also returns newsletter opt-outs, whose reason is unsubscribe.
const SUPPRESSION_LIST_REASONS = [...SUPPRESSION_REASONS, "unsubscribe"] as const;
const SUBSCRIBER_SKIP_REASONS = [
  "unsubscribed",
  "complaint",
  "hard_bounce",
  "soft_bounce",
  "manual",
  "not_resubscribable_status",
] as const;
const SUBSCRIBER_INVALID_REASONS = [
  "malformed",
  "duplicate",
  "role_address",
  "test_address",
  "disposable_domain",
  "typo",
  "spam_trap",
  "no_mail_domain",
  "undeliverable",
] as const;
const SUPPRESSION_SCOPES = ["all", "marketing", "transactional", "mailbox"] as const;
const CREATE_SUPPRESSION_SCOPES = ["all", "marketing"] as const;
const SUPPRESSION_REMOVAL_OUTCOMES = [
  "removed",
  "not_found",
  "skipped_consent_opt_out",
  "failed",
] as const;
const SYSTEM_FOLDER_NAMES = [
  "inbox",
  "starred",
  "sent",
  "drafts",
  "archive",
  "junk",
  "trash",
] as const;
const MAILBOX_RULE_MATCH_MODES = ["all", "any"] as const;
const MAILBOX_RULE_SYSTEM_TARGET_ROLES = ["inbox", "archive", "junk", "trash"] as const;
const MEMBER_ROLES = ["owner", "admin", "member"] as const;
const MEMBER_MAILBOX_ACCESS_SCOPES = ["all", "selected"] as const;
const INVITATION_ROLES = ["admin", "member"] as const;
const JMAP_KEYWORDS = ["$flagged", "$seen", "$draft", "$answered", "$forwarded"] as const;
const NEWSLETTER_STATUSES = [
  "draft",
  "imported",
  "pending_approval",
  "approved",
  "scheduled",
  "in_review",
  "sending",
  "paused",
  "sent",
  "published",
  "cancelled",
  "failed",
] as const;
const NEWSLETTER_DOMAIN_STATUSES = [
  "pending",
  "verifying",
  "verified",
  "failed",
  "disabled",
] as const;
const NEWSLETTER_DOMAIN_RECORD_STATUSES = ["pending", "verified", "failed"] as const;
const NEWSLETTER_ARCHIVE_VISIBILITIES = ["private", "public"] as const;
const NEWSLETTER_PUBLISH_TARGETS = ["email_and_website", "email", "website"] as const;
const NEWSLETTER_PUBLISH_TARGET_DESCRIPTION =
  "email_and_website (default): email, plus website and feed when archive_visibility is public. email: never listed. website: website and feed only; the audience needs its website or its feed on.";
const NEWSLETTER_SEND_WINDOW_DESCRIPTION = "Hours to spread the send. 6 (default): 500+ an hour.";
const NEWSLETTER_ARCHIVE_VISIBILITY_DESCRIPTION =
  "public lists an email_and_website issue on the website and feed. Default private. A website issue is always listed.";
const NEWSLETTER_VIEW_IN_BROWSER_DESCRIPTION =
  "Link to the public page. Default: true only for a public email_and_website issue; on update, kept unless archive_visibility changes.";
const NEWSLETTER_STYLING_MODES = ["styled", "plain"] as const;
const NEWSLETTER_PREFLIGHT_STATUSES = ["not_run", "passed", "warning", "failed"] as const;
const NEWSLETTER_PREFLIGHT_ITEM_STATUSES = ["pass", "warn", "fail"] as const;
const NEWSLETTER_TEST_SEND_STATUSES = ["pending", "sent", "failed"] as const;
const COMMON_MAILBOX_PASSWORDS = new Set([
  "password",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty123",
  "password1",
  "iloveyou",
  "sunshine1",
  "princess1",
  "football1",
  "charlie1",
  "access14",
  "trustno1",
  "letmein1",
  "master12",
  "dragon12",
  "monkey12",
  "shadow12",
  "abc12345",
  "password123",
  "admin123",
  "welcome1",
  "qwerty12",
  "passw0rd",
  "p@ssw0rd",
  "changeme",
]);

const publicHttpsUrlSchema = z
  .url()
  .max(2048)
  .refine((value) => isPublicHttpsUrl(value), {
    message: "URL must use https and a public host (no localhost, private IPs, or .internal).",
  });

const newsletterLinkUrlSchema = z
  .url()
  .max(2048)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:" || url.protocol === "mailto:";
    } catch {
      return false;
    }
  }, "URL must be absolute http, https, or mailto.");

const newsletterWebUrlSchema = newsletterLinkUrlSchema.refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "http:" || protocol === "https:";
}, "URL must be absolute http or https.");

const newsletterVideoUrlSchema = publicHttpsUrlSchema.refine((value) => {
  try {
    return /\.(?:mov|mp4|webm)$/i.test(new URL(value).pathname);
  } catch {
    return false;
  }
}, "Video URL must be an absolute https MP4, MOV, or WebM URL.");

const emailSchema = z
  .string()
  .max(EMAIL_MAX_LENGTH * 2)
  .transform((value) => value.trim().toLowerCase())
  .pipe(
    z
      .email()
      .max(EMAIL_MAX_LENGTH)
      .refine((value) => NO_CONTROL_CHARS.test(value), {
        message: "Email must not contain control characters.",
      }),
  );

const recipientNameSchema = z
  .string()
  .max(RECIPIENT_NAME_MAX)
  .refine((value) => NO_CONTROL_CHARS.test(value), {
    message: "Display name must not contain control characters.",
  });

const noControlString = (max: number, fieldName: string) =>
  z
    .string()
    .max(max)
    .refine((value) => NO_CONTROL_CHARS.test(value), {
      message: `${fieldName} must not contain control characters.`,
    });

export const idSchema = z.string().regex(ID_REGEX, "ID must be 1-100 characters of [A-Za-z0-9_-].");

const inboxMessageIdSchema = noControlString(256, "message_id")
  .min(1)
  .describe("JMAP inbox message ID, not a msg_ ID.");

const calendarIdInputSchema = z
  .string()
  .min(1)
  .max(256)
  .refine((value) => NO_CONTROL_CHARS.test(value), {
    message: "Calendar ID must not contain control characters.",
  })
  .describe("Opaque calendar ID.");

const calendarEventIdInputSchema = z
  .string()
  .min(1)
  .max(256)
  .refine((value) => NO_CONTROL_CHARS.test(value), {
    message: "Calendar event ID must not contain control characters.",
  });

export const idempotencyKeySchema = z
  .string()
  .regex(IDEMPOTENCY_REGEX, "Idempotency key must be 1-255 printable ASCII characters.")
  .optional();

export const domainNameSchema = z
  .string()
  .min(1)
  .max(253)
  .regex(DOMAIN_NAME_REGEX, "Must be a valid domain name (e.g. example.com).");

export const paginationInputSchema = z.object({
  cursor: z
    .string()
    .max(8_192, "Cursor must not exceed 8192 characters.")
    .regex(CURSOR_REGEX, "Cursor must contain only [A-Za-z0-9_\\-=.+/].")
    .optional(),
  limit: z.number().int().min(1).max(100).default(25),
});

export const paginationSchema = z.object({
  next_cursor: z.string().nullable(),
  has_more: z.boolean(),
  limit: z.number(),
});

export const statusSchema = z.object({
  status: z.string(),
  version: z.string(),
  time: z.string(),
  request_id: z.string(),
});

export const organizationAccessSchema = z.object({
  object: z.literal("organization_access"),
  organization: z.object({
    id: z.string(),
    name: z.string(),
    default_timezone: z.string().nullable(),
  }),
  plan: z.enum(["free", "solo", "pro", "team", "scale", "newsletter"]),
  has_access: z.boolean(),
  trial: z.object({
    active: z.boolean(),
    ends_at: z.string().nullable(),
    eligible: z.boolean(),
  }),
  mailboxes: z.object({
    limit: z.number().int().nullable().describe("null means no limit."),
    used: z.number().int(),
  }),
  newsletters_allowed: z.boolean(),
});

export const organizationSchema = z.object({
  object: z.literal("organization"),
  id: z.string(),
  name: z.string(),
  default_timezone: z
    .string()
    .nullable()
    .describe(
      "Zone used when a request and the calendar of the person behind the credential name none. Null means Etc/UTC.",
    ),
});

export const organizationAiSettingsSchema = z.object({
  object: z.literal("organization_ai_settings"),
  models_enabled: z.boolean().describe("The organization's own switch for AI features."),
  automatic_send_enabled: z
    .boolean()
    .describe("The organization's own switch for automations sending AI-drafted replies."),
  effective: z
    .object({ models_enabled: z.boolean(), automatic_send_enabled: z.boolean() })
    .describe("Whether each switch is in effect. Shipmail can hold either off for everyone."),
});

export const registrationSchema = z.object({
  expires_at: z.string(),
  auto_renew: z.boolean(),
  renewal_price: z.number(),
  currency: z.string(),
  registered_at: z.string(),
  privacy_enabled: z.boolean(),
});

export const domainSchema = z.object({
  object: z.literal("domain"),
  id: z.string(),
  name: z.string(),
  public_name: z.string().nullable().default(null),
  status: z.enum(DOMAIN_STATUSES),
  managed_by: z.enum(["external", "shipmail"] as const),
  dns_provider: z.string().nullable(),
  mx_verified: z.boolean(),
  spf_verified: z.boolean(),
  dkim_verified: z.boolean(),
  dmarc_verified: z.boolean(),
  dmarc_managed_externally: z.boolean(),
  outbound_verified: z.boolean(),
  catch_all_mailbox_id: z.string().nullable(),
  verified_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  registration: registrationSchema.optional(),
});

export const autoReplySchema = z.object({
  enabled: z.boolean(),
  subject: z.string().nullable(),
  body: z.string().nullable(),
  from_date: z.string().nullable(),
  to_date: z.string().nullable(),
});

export const mailboxSchema = z.object({
  object: z.literal("mailbox"),
  id: z.string(),
  domain_id: z.string(),
  address: z.string().describe("The part before the @."),
  // Optional: an idempotent replay of a response stored before this field existed lacks it.
  email: z
    .string()
    .optional()
    .describe("The full address. Calendar and booking tools take it as mailbox."),
  display_name: z.string().nullable(),
  suspended_at: z.string().nullable(),
  suspension_reasons: z.array(z.enum(["billing", "manual", "security", "abuse"] as const)),
  auto_reply: autoReplySchema,
  agent_security_hold: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const mailboxDeliveryDestinationSchema = z.object({
  id: z.string(),
  address: z.string(),
  display_name: z.string().nullable(),
  status: z.enum(["available", "out_of_office", "suspended", "archived", "unavailable"]),
  out_of_office_end_at: z.string().nullable(),
  responsible_member_count: z.number().int().nonnegative(),
  push_ready_member_count: z.number().int().nonnegative(),
});

const mailboxDeliveryRoutingBaseSchema = z.object({
  object: z.literal("mailbox_delivery_routing"),
  mailbox_id: z.string(),
  source_address: z.string(),
  destinations: z.array(mailboxDeliveryDestinationSchema),
});

export const mailboxDeliveryRoutingSchema = z.discriminatedUnion("mode", [
  mailboxDeliveryRoutingBaseSchema.extend({ mode: z.literal("keep") }),
  mailboxDeliveryRoutingBaseSchema.extend({
    mode: z.literal("fixed"),
    destination_mailbox_id: z.string(),
    fallback_mailbox_id: z.string(),
    activation_state: z.enum(["pending", "active", "failed"]),
    activation_error: z.string().nullable(),
  }),
  mailboxDeliveryRoutingBaseSchema.extend({
    mode: z.literal("round_robin"),
    destination_mailbox_ids: z.array(z.string()),
    fallback_mailbox_id: z.string(),
    activation_state: z.enum(["pending", "active", "failed"]),
    activation_error: z.string().nullable(),
  }),
]);

export const mailboxExportSchema = z.object({
  object: z.literal("mailbox_export"),
  id: z.string(),
  mailbox_id: z.string(),
  status: z.enum(["pending", "processing", "completed", "failed", "expired"] as const),
  format: z.literal("zip"),
  format_version: z.number().int().positive(),
  file_size: z.number().int().nonnegative().nullable(),
  message_count: z.number().int().nonnegative().nullable(),
  folder_count: z.number().int().nonnegative().nullable(),
  error_code: z
    .enum(["source_unavailable", "snapshot_changed", "export_failed"] as const)
    .nullable(),
  download_url: z.url().nullable(),
  download_url_expires_at: z.string().nullable(),
  expires_at: z.string().nullable(),
  created_at: z.string(),
  started_at: z.string().nullable(),
  completed_at: z.string().nullable(),
});

export const mailboxAppPasswordSchema = z.object({
  object: z.literal("mailbox_app_password"),
  id: z.string(),
  mailbox_id: z.string(),
  name: z.string(),
  state: z.enum(["pending_create", "active", "pending_revoke", "revoked", "failed"] as const),
  purpose: z.enum(["operator_client"] as const),
  expires_at: z.string().nullable(),
  allowed_cidrs: z.array(z.string()),
  last_used_at: z.string().nullable(),
  created_at: z.string(),
  revoked_at: z.string().nullable(),
});

export const createdMailboxAppPasswordSchema = mailboxAppPasswordSchema.extend({
  secret: z.string(),
});

export const smtpCredentialSchema = z.object({
  object: z.literal("smtp_credential"),
  id: z.string(),
  from: z.string(),
  name: z.string(),
  username: z.string(),
  host: z.string(),
  ports: z.array(z.object({ port: z.number(), security: z.enum(["tls", "starttls"] as const) })),
  last_used_at: z.string().nullable(),
  created_at: z.string(),
});

export const createdSmtpCredentialSchema = smtpCredentialSchema.extend({
  password: z.string(),
});

export const dnsSetupLinkSchema = z.object({
  object: z.literal("dns_setup_link"),
  url: z.string(),
  expires_at: z.string(),
  automatic_setup_provider: z.string().nullable(),
});

export const transactionalDnsRecordSchema = z.object({
  key: z.string(),
  type: z.string(),
  host: z.string(),
  value: z.string(),
  priority: z.number().nullable(),
  ttl: z.number().nullable(),
  description: z.string(),
  status: z.enum(["pending", "verified", "failed"] as const),
});

export const transactionalDomainSchema = z.object({
  object: z.literal("transactional_domain"),
  id: z.string(),
  name: z.string(),
  root_domain: z.string(),
  status: z.enum(["pending", "verifying", "verified", "failed"] as const),
  mail_from_domain: z.string(),
  dns_records: z
    .array(transactionalDnsRecordSchema)
    .describe(
      "The records to publish at the DNS host before verifying. Empty while setup has not finished.",
    ),
  verified_at: z.string().nullable(),
  created_at: z.string(),
});

export const transactionalSenderSchema = z.object({
  object: z.literal("transactional_sender"),
  id: z.string(),
  from: z.string(),
  display_name: z.string(),
  domain_id: z.string().nullable(),
  mailbox_id: z.string(),
  reply_to: z.string(),
  state: z.enum(["active", "disabled", "revoked"] as const),
  refuse_disposable: z.boolean(),
  smtp_enabled: z.boolean(),
  created_at: z.string(),
});

export const mailboxFolderSchema = z.object({
  object: z.literal("mailbox_folder"),
  id: z.string(),
  name: z.string(),
  parent_id: z.string().nullable(),
  role: z.string().nullable(),
  kind: z.enum(["custom", "system"] as const),
  total_emails: z.number().int().min(0),
  unread_emails: z.number().int().min(0),
  unread_threads: z.number().int().min(0),
  sort_order: z.number().int(),
});

export const mailboxFoldersSchema = z.object({
  object: z.literal("mailbox_folders"),
  mailbox_id: z.string(),
  address: z.string(),
  data: z.array(mailboxFolderSchema),
});

type MailboxRuleConditionInput =
  | {
      readonly type:
        | "from_is"
        | "from_contains"
        | "recipient_is"
        | "recipient_contains"
        | "plus_tag_is"
        | "subject_contains";
      readonly value: string;
    }
  | { readonly type: "has_attachment" | "list_unsubscribe_exists" }
  | {
      readonly type: "group";
      readonly match_mode: "all" | "any";
      readonly conditions: readonly MailboxRuleConditionInput[];
    };

export const mailboxRuleConditionSchema: z.ZodType<MailboxRuleConditionInput> = z.lazy(() =>
  z.union([
    z.object({
      type: z.enum([
        "from_is",
        "from_contains",
        "recipient_is",
        "recipient_contains",
        "plus_tag_is",
        "subject_contains",
      ] as const),
      value: noControlString(256, "condition value").min(1),
    }),
    z.object({
      type: z.enum(["has_attachment", "list_unsubscribe_exists"] as const),
    }),
    z.object({
      type: z.literal("group"),
      match_mode: z.enum(MAILBOX_RULE_MATCH_MODES),
      conditions: z.array(mailboxRuleConditionSchema).min(1).max(10),
    }),
  ]),
);

export const mailboxRuleActionSchema = z.union([
  z.object({
    type: z.literal("move"),
    target: z.union([
      z.object({
        kind: z.literal("system"),
        role: z.enum(MAILBOX_RULE_SYSTEM_TARGET_ROLES),
      }),
      z.object({
        kind: z.literal("custom"),
        folder_id: noControlString(256, "folder_id").min(1),
      }),
    ]),
  }),
  z.object({ type: z.enum(["mark_read", "star"] as const) }),
  z.object({ type: z.literal("send_webhook") }).strict(),
  z.object({ type: z.literal("assign"), member_id: z.string().trim().min(1).max(256) }).strict(),
  z
    .object({
      type: z.literal("forward"),
      forwarding_id: z
        .string()
        .regex(/^fwd_[0-9a-z]{24}$/, "Use a forwarding ID from shipmail_list_mailbox_forwarding.")
        .describe("From shipmail_list_mailbox_forwarding. A pending one gets nothing."),
    })
    .strict(),
]);

export const mailboxRuleSchema = z.object({
  id: z.uuid("Rule ID must be a UUID."),
  mailbox_id: idSchema.describe("Mailbox that owns this rule."),
  name: noControlString(120, "name").trim().min(1),
  enabled: z.boolean(),
  position: z.number().int().min(0).describe("Stable evaluation order. Lower runs first."),
  match_mode: z.enum(MAILBOX_RULE_MATCH_MODES),
  stop: z.boolean(),
  conditions: z.array(mailboxRuleConditionSchema).min(1).max(10),
  actions: z.array(mailboxRuleActionSchema).min(1).max(5),
});

export const mailboxRuleWireSchema = mailboxRuleSchema.omit({ mailbox_id: true });

export const mailboxRulesSchema = z.object({
  object: z.literal("mailbox_rules"),
  mailbox_id: z.string(),
  address: z.string(),
  rules: z.array(mailboxRuleWireSchema),
  folders: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      parent_id: z.string().nullable(),
      role: z.string().nullable(),
      kind: z.enum(["custom", "system"] as const),
    }),
  ),
});

export const mailboxIdentitySchema = z.object({
  object: z.literal("mailbox_identity"),
  id: z.string(),
  name: z.string(),
  email: z.string(),
});

export const mailboxIdentitiesSchema = z.object({
  object: z.literal("mailbox_identities"),
  mailbox_id: z.string(),
  address: z.string(),
  data: z.array(mailboxIdentitySchema),
});

export const inboxEmailHeaderSchema = z.object({
  name: z.string().nullable(),
  email: z.string().nullable(),
});

export const inboxAttachmentSchema = z.object({
  part_id: z.string(),
  blob_id: z.string(),
  name: z.string().nullable(),
  content_type: z.string(),
  size: z.number(),
  download_path: z.string(),
});

export const inboxBodyPartSchema = z.object({
  part_id: z.string(),
  type: z.string(),
});

export const inboxBodyValueSchema = z.object({
  value: z.string(),
  is_encoding_problem: z.boolean(),
});

export const inboxMessageSecuritySchema = z.object({
  status: z.enum(["flagged", "not_flagged", "not_scanned"] as const),
  risk_codes: z.array(
    z.enum([
      "instruction_override",
      "prompt_or_secret_disclosure",
      "role_override",
      "covert_instruction",
      "hidden_html_instruction",
      "context_exfiltration",
      "oversized_untrusted_content",
      "unauthorized_action",
    ] as const),
  ),
  scanner: z.literal("pattern_v1"),
  content_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  review: z
    .object({
      decision: z.literal("released"),
      released_at: z.string(),
      released_by: z.enum(["user", "api_key"] as const),
    })
    .nullable(),
});

export const emailAuthVerdictSchema = z.enum([
  "pass",
  "fail",
  "softfail",
  "neutral",
  "none",
  "temperror",
  "permerror",
  "policy",
  "unknown",
] as const);

export const emailAuthenticationResultsSchema = z.object({
  spf: emailAuthVerdictSchema,
  dkim: emailAuthVerdictSchema,
  dmarc: emailAuthVerdictSchema,
  spam: z.object({
    isSpam: z.boolean().nullable(),
    scoreMilli: z.number().int().nullable(),
  }),
  raw: z.object({
    authenticationResults: z.string().nullable(),
    receivedSpf: z.string().nullable(),
    spamStatus: z.string().nullable(),
  }),
});

export const inboxMessageSchema = z.object({
  object: z.literal("inbox_message"),
  id: z.string(),
  thread_id: z
    .string()
    .describe(
      "Deprecated mail-server thread ID. Unchanged and still supported; conversation_id is the stable identifier.",
    ),
  conversation_id: z
    .string()
    .nullable()
    .describe("Stable Shipmail conversation ID. thread_id is deprecated."),
  mailbox_id: z.string(),
  address: z.string(),
  folder_ids: z.array(z.string()),
  keywords: z.record(z.string(), z.boolean()),
  from: z.array(inboxEmailHeaderSchema).nullable(),
  to: z.array(inboxEmailHeaderSchema).nullable(),
  subject: z.string().nullable(),
  received_at: z.string(),
  preview: z.string(),
  has_attachment: z.boolean(),
  size: z.number(),
  authentication_results: emailAuthenticationResultsSchema.nullable(),
  security: inboxMessageSecuritySchema,
  category: z
    .enum(["human", "out_of_office", "auto_reply", "bounce", "bulk", "notification"])
    .nullish()
    .describe(
      "What kind of mail it is, from its headers, sender and subject. Skip anything but human to avoid answering a robot. The sender controls these values, so it is a hint, never a security decision. Null while the message is held.",
    ),
  out_of_office_until: z
    .string()
    .nullish()
    .describe("The day an out-of-office sender says they are back, as YYYY-MM-DD. Null otherwise."),
  mentioned_contacts: z
    .array(
      z.object({
        email: z.string(),
        name: z
          .string()
          .nullable()
          .describe("Only when the reply writes it right next to the address."),
      }),
    )
    .nullish()
    .describe(
      "For out_of_office and auto_reply mail, up to 5 addresses the reply names, such as a colleague to contact instead. Leaves out the sender, the receiving mailbox and the organization's own domains. Null for any other category.",
    ),
  verification_code: z
    .string()
    .nullish()
    .describe(
      "The sign-in, verification or one-time code the message carries, such as 482913. Null when there is none, for drafts, for a message in Junk and while the message is held.",
    ),
});

export const inboxFullMessageSchema = inboxMessageSchema.omit({ object: true }).extend({
  object: z.literal("inbox_message_full"),
  cc: z.array(inboxEmailHeaderSchema).nullable(),
  reply_to: z.array(inboxEmailHeaderSchema).nullable(),
  message_id: z.array(z.string()).nullable(),
  in_reply_to: z.array(z.string()).nullable(),
  references: z.array(z.string()).nullable(),
  body_values: z.record(z.string(), inboxBodyValueSchema),
  text_body: z.array(inboxBodyPartSchema),
  html_body: z.array(inboxBodyPartSchema),
  attachments: z.array(inboxAttachmentSchema),
  reply_text: z
    .string()
    .nullable()
    .describe(
      "What the sender newly wrote, without quoted history or signature. Null when nothing is left; read body_values then.",
    ),
});

export const inboxAttachmentContentSchema = inboxAttachmentSchema
  .omit({ download_path: true })
  .extend({
    object: z.literal("inbox_attachment_content"),
    mailbox_id: z.string(),
    message_id: z.string(),
    text: z.string().optional(),
    text_truncated: z
      .boolean()
      .optional()
      .describe("True if Shipmail stopped at 100,000 characters or 2,000 PDF pages."),
  });

export const deliveryStatusSchema = z
  .object({
    status: z.string().nullable().describe("Enhanced status code, such as 5.1.1."),
    action: z.string().nullable().describe("failed, delayed, delivered, relayed or expanded."),
    diagnostic_code: z.string().nullable(),
    final_recipient: z.string().nullable(),
    reporting_mta: z.string().nullable(),
  })
  .describe(
    "What a bounce or other delivery report says, for the first failed recipient or else the first.",
  );

export const inboxMessageDetailSchema = inboxFullMessageSchema.extend({
  delivery_status: deliveryStatusSchema
    .nullable()
    .optional()
    .describe("Null for messages that are not delivery reports, and for held messages."),
});

export const inboxMessageRawSchema = z.object({
  object: z.literal("inbox_message_raw"),
  mailbox_id: z.string(),
  message_id: z.string(),
  size: z.number().int().describe("Size of the stored message in bytes."),
  text: z.string().describe("The stored message as MIME text: headers, then the encoded body."),
});

const searchIndexIncompleteSchema = z.literal(true).optional();

export const inboxMessagesSchema = z.object({
  object: z.literal("inbox_messages"),
  search_index_incomplete: searchIndexIncompleteSchema.describe(
    "True during a search index rebuild for live messages filtered by search_text, from, to, or subject. The page and its counts may be incomplete.",
  ),
  mailbox_id: z.string(),
  address: z.string(),
  data: z.array(inboxFullMessageSchema),
  junk_total: z
    .number()
    .nullable()
    .describe(
      "Messages in Junk that match the other filters, counted on the first page when a folder filter leaves Junk out. Null otherwise.",
    ),
  pagination: z.object({
    limit: z.number(),
    total: z.number(),
    has_more: z.boolean(),
    next_cursor: z.string().nullable(),
  }),
});

// The list tool returns summaries instead of full messages: a single page of
// full bodies from a real mailbox is multiple megabytes, which exceeds every
// MCP host's tool-result budget. Full content stays on the single-message tool.
export const inboxMessageSummariesSchema = inboxMessagesSchema.extend({
  data: z.array(inboxMessageSchema),
});

const inboxThreadAttentionStateSchema = z.enum(INBOX_THREAD_ATTENTION_STATES);

const attentionStatesInputSchema = z
  .array(inboxThreadAttentionStateSchema)
  .min(1)
  .max(INBOX_THREAD_ATTENTION_STATES.length);

const attentionWindowInputShape = {
  after: z.iso
    .datetime({ offset: true })
    .optional()
    .describe("Inclusive, on attention_since or else the last message time."),
  before: z.iso.datetime({ offset: true }).optional().describe("Exclusive."),
};

function afterPrecedesBefore(value: {
  readonly after?: string | undefined;
  readonly before?: string | undefined;
}): boolean {
  return (
    !value.after ||
    !value.before ||
    new Date(value.after).getTime() < new Date(value.before).getTime()
  );
}

const AFTER_PRECEDES_BEFORE = { message: "after must be earlier than before.", path: ["after"] };

export const replyTargetSchema = z.object({
  state: z
    .enum(["on_track", "at_risk", "missed"])
    .describe("at_risk once warn_at has passed, missed once due_at has passed."),
  service_level_id: z.string().nullable(),
  started_at: z.string(),
  warn_at: z.string(),
  due_at: z.string(),
});

const conversationCustomerShape = {
  customer_id: z.string().nullable().describe("The customer this conversation belongs to."),
  reply_target: replyTargetSchema
    .nullable()
    .describe("The open reply clock, or null when no reply is owed or reply times are off."),
};

export const inboxThreadSummarySchema = z.object({
  object: z.literal("inbox_thread_summary"),
  id: z.string(),
  thread_id: z
    .string()
    .describe(
      "Deprecated mail-server thread ID. Unchanged and still supported; conversation_id is the stable identifier.",
    ),
  conversation_id: z.string().describe("Stable Shipmail conversation ID. thread_id is deprecated."),
  attention_state: inboxThreadAttentionStateSchema,
  version: z.number().int(),
  attention_since: z.string().nullable(),
  done_at: z.string().nullable(),
  follow_up_at: z.string().nullable(),
  assigned_member_id: z.string().nullable(),
  follower_member_ids: z.array(z.string()),
  subject: z.string().nullable(),
  latest_from_address: z.string().nullable(),
  message_count: z.number().int(),
  first_message_at: z.string(),
  last_message_at: z.string(),
  latest_message_id: z.string().nullable(),
  latest_email_id: z.string().nullable(),
  latest_inbound_message_id: z.string().nullable(),
  latest_inbound_email_id: z.string().nullable(),
  latest_inbound_at: z.string().nullable(),
  latest_outbound_message_id: z.string().nullable(),
  latest_outbound_email_id: z.string().nullable(),
  latest_outbound_at: z.string().nullable(),
  ...conversationCustomerShape,
});

export const inboxThreadsSchema = z.object({
  object: z.literal("inbox_threads"),
  search_index_incomplete: searchIndexIncompleteSchema.describe(
    "Reserved for index-backed results. The thread attention queue uses database results during a search index rebuild.",
  ),
  mailbox_id: z.string(),
  data: z.array(inboxThreadSummarySchema),
  summary: z.record(inboxThreadAttentionStateSchema, z.number().int()),
  pagination: z.object({
    limit: z.number().int(),
    has_more: z.boolean(),
    next_cursor: z.string().nullable(),
    snapshot_at: z.string(),
  }),
});

export const inboxThreadAttentionResultSchema = z.object({
  object: z.literal("inbox_thread_attention"),
  id: z.string(),
  thread_id: z
    .string()
    .describe(
      "Deprecated mail-server thread ID. Unchanged and still supported; conversation_id is the stable identifier.",
    ),
  conversation_id: z.string().describe("Stable Shipmail conversation ID. thread_id is deprecated."),
  attention_state: inboxThreadAttentionStateSchema,
  version: z.number().int(),
  attention_since: z.string().nullable(),
  done_at: z.string().nullable(),
  follow_up_at: z.string().nullable(),
  // Optional: an idempotent replay of a response stored before the field existed lacks it.
  assigned_member_id: z.string().nullable().optional(),
});

const replyDraftStatusSchema = z.enum([
  "draft",
  "sending",
  "sent",
  "invalidated",
  "failed",
] as const);
const replyDraftRecipientSchema = z.object({ address: z.string(), name: z.string().nullable() });
const draftAttachmentSchema = z.object({
  id: z
    .string()
    .describe(
      "Names the file in the stored draft as it is now. It changes after every update; read the draft again for current ids.",
    ),
  name: z.string().nullable(),
  type: z.string(),
  size: z.number(),
});

export const inboxReplyDraftSchema = z.object({
  object: z.literal("inbox_reply_draft"),
  id: z.string(),
  mailbox_id: z.string(),
  thread_id: z
    .string()
    .describe(
      "Deprecated mail-server thread ID. Unchanged and still supported; conversation_id is the stable identifier.",
    ),
  conversation_id: z.string().describe("Stable Shipmail conversation ID. thread_id is deprecated."),
  based_on_message_id: z.string().nullable(),
  expected_version: z.number().int(),
  reply_mode: z.enum(["reply", "reply_all"] as const),
  status: replyDraftStatusSchema,
  to: z
    .array(replyDraftRecipientSchema)
    .describe("Empty, like cc, once the stored draft no longer exists (after a send or cleanup)."),
  cc: z.array(replyDraftRecipientSchema),
  subject: z.string().nullable(),
  html: z
    .string()
    .nullable()
    .describe("Stored HTML after sanitisation. Null once the stored draft no longer exists."),
  text: z
    .string()
    .nullable()
    .describe("Stored text part. Null once the stored draft no longer exists."),
  content_sha256: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .nullable()
    .describe("Hash of the complete canonical subject/text/HTML snapshot. Null when unavailable."),
  quote_history: z
    .boolean()
    .describe(
      "Whether the send quotes the answered message below the text. html and text hold only the draft's own text.",
    ),
  sent_message_id: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  sent_at: z.string().nullable(),
  attachments: z.array(draftAttachmentSchema).optional(),
  review_url: z
    .string()
    .nullable()
    .optional()
    .describe(
      "Link for a person to review this one draft and send it, or null when the draft is not in draft status or the key is in test mode. The person must be signed in with access to the mailbox. Opening it sends nothing, and it stops working after the send.",
    ),
});

const removedFormattingSchema = z
  .array(z.string())
  .describe(
    "Formatting the HTML sanitiser dropped: 'table' for any table part, 'h4' to 'h6', and other dropped elements such as 'script'. Their text stays as paragraphs.",
  );

export const inboxReplyDraftWriteSchema = inboxReplyDraftSchema.extend({
  removed_formatting: removedFormattingSchema,
});

export const inboxReplyDraftListSchema = z.object({
  object: z.literal("list"),
  data: z.array(inboxReplyDraftSchema),
});

export const inboxDraftSchema = z.object({
  object: z.literal("inbox_draft"),
  id: z.string().describe("The draft's id. It stays the same when the draft is corrected."),
  message_id: z
    .string()
    .describe("Inbox message that holds the draft now. It changes with every correction."),
  mailbox_id: z.string(),
  from: replyDraftRecipientSchema,
  to: z.array(replyDraftRecipientSchema),
  cc: z.array(replyDraftRecipientSchema),
  bcc: z.array(replyDraftRecipientSchema),
  subject: z.string(),
  html: z.string().nullable(),
  text: z.string().nullable(),
  removed_formatting: removedFormattingSchema,
  created_at: z.string(),
  attachments: z.array(draftAttachmentSchema).optional(),
  review_url: z
    .string()
    .nullable()
    .optional()
    .describe(
      "Link for a person to review this one draft and send it, or null for a test-mode key. The person must be signed in with access to the mailbox. Opening it sends nothing, and it stops working once the draft is sent or deleted, or a person replaces it in the inbox. A correction through the API keeps it working.",
    ),
});

const sendArchiveStatusSchema = z.enum(["not_requested", "pending", "done", "failed", "cancelled"]);

export const inboxReplyDraftSendSchema = z.object({
  object: z.literal("inbox_reply_draft_send"),
  draft_id: z.string(),
  status: replyDraftStatusSchema,
  message: z.lazy(() => messageSchema),
  archive: sendArchiveStatusSchema.optional(),
});

export const replyScanSchema = z.object({
  object: z.literal("reply_scan"),
  id: z.string(),
  mailbox_ids: z.array(z.string()),
  after: z.string(),
  before: z.string(),
  snapshot_at: z.string(),
  status: z.literal("completed"),
  candidate_count: z.number().int(),
  completed_at: z.string(),
  created_at: z.string(),
});

export const replyScanCandidateSchema = z.object({
  object: z.literal("reply_scan_candidate"),
  id: z.string(),
  mailbox_id: z.string(),
  thread_id: z
    .string()
    .describe(
      "Deprecated mail-server thread ID. Unchanged and still supported; conversation_id is the stable identifier.",
    ),
  conversation_id: z.string().describe("Stable Shipmail conversation ID. thread_id is deprecated."),
  tracked_thread_id: z.string().describe("Same value as conversation_id, kept for compatibility."),
  latest_message_id: z.string().nullable(),
  latest_email_id: z.string().nullable(),
  latest_inbound_message_id: z.string().nullable(),
  latest_inbound_email_id: z.string().nullable(),
  version: z.number().int(),
  attention_since: z.string(),
  subject: z.string().nullable(),
});

export const replyScanResultsSchema = z.object({
  object: z.literal("reply_scan_results"),
  scan_id: z.string(),
  data: z.array(replyScanCandidateSchema),
  pagination: z.object({
    limit: z.number().int(),
    has_more: z.boolean(),
    next_cursor: z.string().nullable(),
  }),
});

export const inboxThreadSchema = z.object({
  object: z.literal("inbox_thread"),
  mailbox_id: z.string(),
  address: z.string(),
  thread_id: z
    .string()
    .describe(
      "Deprecated mail-server thread ID. Unchanged and still supported; conversation_id is the stable identifier.",
    ),
  conversation_id: z
    .string()
    .nullable()
    .describe("Stable Shipmail conversation ID. thread_id is deprecated."),
  version: z
    .number()
    .int()
    .nullable()
    .describe(
      "Current conversation version. Pass it as expected_version when creating a reply draft. Null when the thread has no conversation.",
    ),
  ...conversationCustomerShape,
  data: z.array(inboxFullMessageSchema),
});

export const inboxMessageActionSchema = z.object({
  object: z.literal("inbox_message_action"),
  mailbox_id: z.string(),
  address: z.string(),
  message_id: z.string(),
  ok: z.literal(true),
  folder_ids: z
    .array(z.string())
    .nullable()
    .describe("Folders the message is in after the change. Null when it could not be read back."),
  keywords: z.record(z.string(), z.boolean()).nullable(),
});

const folderNameSchema = z
  .string()
  .transform((name) => name.trim())
  .pipe(
    noControlString(100, "name")
      .min(1)
      .refine((name) => {
        const normalized = name.trim().toLowerCase();
        return (
          normalized.length > 0 &&
          !name.includes("/") &&
          !name.includes("\\") &&
          !SYSTEM_FOLDER_NAMES.some((systemName) => systemName === normalized)
        );
      }, "Invalid or reserved folder name."),
  );

const folderIdSchema = noControlString(256, "folder_id").min(1);

export const mailboxForwardingSchema = z.object({
  object: z.literal("mailbox_forwarding"),
  id: z.string(),
  mailbox_id: z.string(),
  destination: emailSchema,
  sender: emailSchema.nullable(),
  recipient: emailSchema.nullable(),
  rules_only: z
    .boolean()
    .describe("Forwards only the mail an inbox rule with a forward action sends to it."),
  skip_automated: z
    .boolean()
    .describe("Bounces and automatic replies stay in the mailbox and are not forwarded."),
  status: z.enum(["pending", "active"] as const),
  verification_sent_at: z.string().nullable(),
  verified_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const mailboxForwardingListSchema = z.object({
  object: z.literal("mailbox_forwarding_list"),
  mailbox_id: z.string(),
  data: z.array(mailboxForwardingSchema).max(3),
});

export const mailboxAliasSchema = z.object({
  object: z.literal("mailbox_alias"),
  id: z.string(),
  mailbox_id: z.string(),
  domain_id: z.string(),
  address: z.string().describe("The local part, such as sales for sales@example.com."),
  email: emailSchema.describe("The full address the alias receives mail on."),
  created_at: z.string(),
});

const mailboxAliasListSchema = z.object({
  object: z.literal("mailbox_alias_list"),
  mailbox_id: z.string(),
  data: z.array(mailboxAliasSchema),
});

export const recipientObjectSchema = z.object({
  address: emailSchema,
  name: recipientNameSchema.nullable().optional(),
});

export const recipientInputSchema = z.union([emailSchema, recipientObjectSchema]);

const messageMetadataValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const messageMetadataSchema = z
  .record(noControlString(64, "metadata key").min(1), messageMetadataValueSchema)
  .refine((value) => Object.keys(value).length <= 20, {
    message: "metadata must contain at most 20 keys.",
  })
  .refine((value) => Buffer.byteLength(JSON.stringify(value), "utf8") <= 8_192, {
    message: "metadata must be at most 8 KB.",
  });

const sourceRfcMessageIdSchema = noControlString(998, "source_rfc_message_id").regex(
  /^<[^<>\s@]+@[^<>\s@]+>$/,
  "source_rfc_message_id must be an ASCII RFC Message-ID in <local@domain> form.",
);

const outboundHeaderSchema = z
  .object({
    name: noControlString(78, "header name").regex(/^[A-Za-z0-9-]+$/),
    value: noControlString(998, "header value").min(1),
  })
  .superRefine((header, ctx) => {
    const name = header.name.toLowerCase();
    const allowed =
      name === "list-unsubscribe" ||
      name === "list-unsubscribe-post" ||
      name === "otp-token" ||
      (name.startsWith("x-") &&
        !name.startsWith("x-spam-") &&
        !name.startsWith("x-ses-") &&
        !name.startsWith("x-sm-") &&
        !name.startsWith("x-shipmail-"));
    if (!allowed) {
      ctx.addIssue({ code: "custom", message: "Header is not allowed." });
    }
    if (name === "list-unsubscribe-post" && header.value !== "List-Unsubscribe=One-Click") {
      ctx.addIssue({
        code: "custom",
        message: "List-Unsubscribe-Post must be List-Unsubscribe=One-Click.",
      });
    }
    if (
      name === "otp-token" &&
      (!/^"[A-Za-z0-9]{4,12}";/.test(header.value.trim()) ||
        !/;[ ]*origin="https?:\/\//.test(header.value))
    ) {
      ctx.addIssue({
        code: "custom",
        // The API checks the full draft-goto-otp-token form; this only keeps MCP at least as loose.
        message: 'OTP-Token must be "<code>"; origin="https://<host>".',
      });
    }
    if (name === "list-unsubscribe" && !/<https:\/\/[^>]+>/i.test(header.value)) {
      ctx.addIssue({ code: "custom", message: "List-Unsubscribe must contain an HTTPS URL." });
    }
  });

const outboundHeadersSchema = z.array(outboundHeaderSchema).max(20);

export const messageSchema = z.object({
  archive: sendArchiveStatusSchema.optional(),
  object: z.literal("message"),
  id: z.string(),
  mailbox_id: z.string(),
  thread_id: z
    .string()
    .nullable()
    .describe(
      "Deprecated mail-server thread ID. Unchanged and still supported; conversation_id is the stable identifier.",
    ),
  conversation_id: z
    .string()
    .nullable()
    .describe("Stable Shipmail conversation ID. thread_id is deprecated."),
  source_rfc_message_id: z.string().nullable(),
  delivered_rfc_message_id: z.string().nullable(),
  client_reference: z.string().nullable(),
  // Optional so this package keeps working against a server that predates the field.
  batch_id: z
    .string()
    .nullable()
    .optional()
    .describe("msgb_ ID of the batch this message was sent in, or null."),
  metadata: z.record(z.string(), messageMetadataValueSchema),
  headers: outboundHeadersSchema,
  subject: z.string().nullable(),
  from_address: z.string().nullable(),
  to_addresses: z.array(recipientObjectSchema).nullable(),
  cc_addresses: z.array(recipientObjectSchema).nullable(),
  bcc_addresses: z.array(recipientObjectSchema).nullable(),
  attachments: z
    .array(
      z.object({
        filename: z.string(),
        size: z.number(),
        content_type: z.string(),
      }),
    )
    .nullable(),
  source: z.enum(MESSAGE_SOURCES),
  mode: z.enum(["live", "test"] as const),
  status: z.enum(MESSAGE_STATUSES),
  rule_disposition: z
    .object({
      matched_rule_ids: z
        .array(z.string())
        .describe("Inbox rule IDs that matched this inbound message, in evaluation order."),
      stop_rule_id: z
        .string()
        .nullable()
        .describe("Inbox rule ID that stopped further processing, if any."),
    })
    .nullable()
    .describe("Inbox rule evaluation recorded for this tracked message at delivery."),
  scheduled_at: z.string().nullable(),
  cancel_if_replied: z.boolean().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const messageAnalyticsSchema = z.object({
  object: z.literal("message_analytics"),
  id: z.string(),
  mailbox_id: z.string(),
  thread_id: z
    .string()
    .nullable()
    .describe(
      "Deprecated mail-server thread ID. Unchanged and still supported; conversation_id is the stable identifier.",
    ),
  conversation_id: z
    .string()
    .nullable()
    .describe("Stable Shipmail conversation ID. thread_id is deprecated."),
  client_reference: z.string().nullable(),
  direction: z.enum(["inbound", "outbound"] as const),
  contact_addresses: z.array(z.string()),
  recipient_count: z.number().int().nonnegative(),
  attachment_count: z.number().int().nonnegative(),
  source: z.enum(MESSAGE_SOURCES),
  mode: z.enum(["live", "test"] as const),
  status: z.enum(MESSAGE_STATUSES),
  scheduled_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const scheduledMessageSchema = z.object({
  object: z.literal("scheduled_message"),
  id: z.string(),
  scheduled_message_id: z.string(),
  // Optional so this package keeps working against a server that predates the field.
  status: z.enum(["scheduled", "settling", "cancelled"] as const).optional(),
  cancel_if_replied: z.boolean().optional(),
  cancel_reason: z.literal("recipient_replied").nullable().optional(),
  kind: z.enum(["scheduled", "undo"] as const),
  mailbox_id: z.string(),
  mailbox_address: z.string(),
  from_address: z.string(),
  identity_id: z.string(),
  mode: z.enum(["live", "test"] as const),
  subject: z.string(),
  to: z.array(recipientObjectSchema),
  cc: z.array(recipientObjectSchema),
  bcc: z.array(recipientObjectSchema),
  attachments: z.array(
    z.object({
      filename: z.string(),
      size: z.number(),
      content_type: z.string(),
    }),
  ),
  scheduled_at: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
  last_error: z.string().nullable(),
  draft_email_id: z.string().optional(),
  from_name: z.string().optional(),
  text: z.string().optional(),
  html: z.string().optional(),
  in_reply_to: z.string().nullable().optional(),
  references: z.array(z.string()).optional(),
  uploaded_attachments: z
    .array(
      z.object({
        blob_id: z.string(),
        filename: z.string(),
        content_type: z.string(),
        size: z.number(),
      }),
    )
    .optional(),
});

export const threadSchema = z.object({
  object: z.literal("thread"),
  id: z.string(),
  conversation_id: z.string().describe("Stable Shipmail conversation ID. thread_id is deprecated."),
  mailbox_id: z.string(),
  subject: z.string().nullable(),
  message_count: z.number(),
  latest_message: messageSchema,
  // Optional so this package keeps working against a server that predates the fields.
  attention_state: serverEnum(INBOX_THREAD_ATTENTION_STATES).optional(),
  attention_since: z
    .string()
    .nullable()
    .optional()
    .describe(
      "When the thread entered attention_state: for waiting_on_them, when the tracked message went out; for follow_up_due, the follow-up date.",
    ),
  created_at: z.string(),
  updated_at: z.string(),
});

export const domainVerificationSchema = z.object({
  all_verified: z.boolean(),
  records: z.object({
    mx: z.boolean(),
    spf: z.boolean(),
    dkim: z.boolean(),
    dmarc: z.boolean(),
  }),
  outbound_verified: z.boolean(),
  outbound_error: z.boolean(),
  existing_spf: z.string().nullable(),
  suggested_spf: z.string().nullable(),
  conflicting_mx: z.array(z.string()),
  dmarc_valid: z.boolean(),
  dmarc_exact_match: z.boolean(),
  dmarc_record_value: z.string().nullable(),
  dmarc_managed_externally: z.boolean(),
});

export const domainDnsRecordSchema = z.object({
  key: z.enum(["mx", "spf", "mail_from_mx", "mail_from_spf", "dkim", "dmarc"] as const),
  type: z.enum(["MX", "TXT"] as const),
  host: z.string(),
  value: z.string().nullable(),
  priority: z.number().int().nullable(),
  ttl: z.number().int().positive(),
  status: z.enum(["verified", "not_found", "mismatch", "pending"] as const),
  found_values: z.array(z.string()),
});

export const domainDnsRecordSetSchema = z.object({
  object: z.literal("dns_record_set"),
  domain_id: z.string(),
  domain_name: z.string(),
  all_verified: z.boolean(),
  checked_at: z.string(),
  records: z.array(domainDnsRecordSchema),
});

const domainHealthDeliveryCountsSchema = z.object({
  recipients: z.number().int().nonnegative(),
  delivered: z.number().int().nonnegative(),
  bounced: z.number().int().nonnegative(),
  deferred: z.number().int().nonnegative(),
  complained: z.number().int().nonnegative(),
  delivery_rate: z.number().min(0).max(100).nullable(),
});

export const domainHealthSchema = z.object({
  object: z.literal("domain_health"),
  domain_id: z.string(),
  domain: z.string(),
  generated_at: z.string(),
  dns: z.object({
    mx: z.boolean(),
    spf: z.boolean(),
    dkim: z.boolean(),
    dmarc: z.boolean(),
    last_checked_at: z.string().nullable(),
  }),
  blocklist: z.object({
    list: z.literal("spamhaus_dbl"),
    listed: z.boolean(),
    listed_since: z.string().nullable(),
  }),
  delivery: domainHealthDeliveryCountsSchema.extend({
    since: z.string(),
    until: z.string(),
    failed: z.number().int().nonnegative(),
    suppressed: z.number().int().nonnegative(),
    queued: z.number().int().nonnegative(),
    sent: z.number().int().nonnegative(),
    providers: z.array(
      domainHealthDeliveryCountsSchema.extend({
        provider: z.enum(["google", "microsoft", "yahoo", "apple", "other"] as const),
      }),
    ),
  }),
});

export const domainSearchResultSchema = z.object({
  domain_name: z.string(),
  available: z.boolean(),
  purchase_price: z.number().nullable(),
  renewal_price: z.number().nullable(),
  currency: z.string(),
  premium: z.boolean(),
});

export const webhookSchema = z.object({
  object: z.literal("webhook"),
  id: z.string(),
  url: z.string(),
  events: z.array(serverEnum(WEBHOOK_EVENT_TYPES)),
  active: z.boolean(),
  description: z.string().nullable(),
  mailbox_ids: z.array(z.string()).nullable(),
  domain_ids: z.array(z.string()).nullable(),
  has_authorization: z
    .boolean()
    .describe("True when deliveries carry an Authorization header. The value is never returned."),
  has_standard_webhooks_secret: z
    .boolean()
    .describe(
      "True when deliveries carry Standard Webhooks signatures from a stored signing secret. The secret is never returned.",
    ),
  include_reply_text: z
    .boolean()
    .describe("True when message.received deliveries carry reply_text."),
  authenticated_senders_only: z
    .boolean()
    .describe("True when message.received is skipped when sender_authenticated is false."),
  allowed_senders: z
    .array(z.string())
    .nullable()
    .describe(
      "Addresses and domains message.received is limited to. Null when every sender is delivered.",
    ),
  created_at: z.string(),
  updated_at: z.string(),
});

export const memberMailboxAccessSchema = z
  .object({
    scope: z.enum(MEMBER_MAILBOX_ACCESS_SCOPES),
    mailbox_ids: z
      .array(z.string())
      .describe(
        'Mailbox IDs visible to this API credential. Empty when scope is "all"; for "selected", the list can be partial when the credential reaches only some granted mailboxes.',
      ),
  })
  .refine((access) => access.scope !== "all" || access.mailbox_ids.length === 0, {
    message: 'mailbox_ids must be empty when scope is "all".',
    path: ["mailbox_ids"],
  });

export const memberSchema = z.object({
  object: z.literal("member"),
  id: z.string(),
  email: z.string(),
  name: z.string(),
  role: z.enum(MEMBER_ROLES),
  mailbox_access: memberMailboxAccessSchema,
  manage_only: z
    .boolean()
    .optional()
    .describe(
      "true for a Manage only Owner or Admin: sets up domains, mailboxes and settings, cannot read mail, holds no seat.",
    ),
  created_at: z.string(),
});

export const invitationSchema = z.object({
  status: z.enum(["pending", "awaiting_approval", "expired"]),
  claim: z.object({ email: z.string(), claimed_at: z.string() }).nullable(),
  object: z.literal("invitation"),
  id: z.string(),
  email: z.string(),
  role: z.enum(INVITATION_ROLES),
  mailbox_access: memberMailboxAccessSchema,
  newsletter_role: z
    .literal("editor")
    .nullable()
    .describe('"editor" lets the invitee edit newsletters. Only a member can carry it.'),
  manage_only: z
    .boolean()
    .optional()
    .describe("true for an Admin invited as Manage only: joins without mail access or a seat."),
  created_at: z.string(),
  expires_at: z.string().nullable(),
});

export const webhookWithSecretSchema = webhookSchema.extend({
  secret: z.string(),
});

export const eventQueueSchema = z.object({
  object: z.literal("event_queue"),
  id: z.string(),
  events: z.array(serverEnum(WEBHOOK_EVENT_TYPES)),
  description: z.string().nullable(),
  mailbox_ids: z.array(z.string()).nullable(),
  domain_ids: z.array(z.string()).nullable(),
  include_reply_text: z.boolean().describe("True when message.received events carry reply_text."),
  authenticated_senders_only: z
    .boolean()
    .describe("True when message.received is skipped when sender_authenticated is false."),
  allowed_senders: z
    .array(z.string())
    .nullable()
    .describe(
      "Addresses and domains message.received is limited to. Null when every sender is kept.",
    ),
  created_at: z.string(),
});

export const webhookEventEnvelopeSchema = z.object({
  version: z.string(),
  event_id: z.string().describe("Unique per event. Dedupe on it and pass it to ack."),
  event_type: z.string(),
  created_at: z.string(),
  test: z.boolean(),
  data: z.unknown(),
});

export const webhookDeliverySchema = z.object({
  object: z.literal("webhook_delivery"),
  id: z.string(),
  event_id: z.string(),
  event_type: serverEnum(WEBHOOK_DELIVERY_EVENT_TYPES),
  mode: z.enum(["live", "test"] as const),
  status: z.enum(WEBHOOK_DELIVERY_STATUSES),
  attempts: z.number(),
  last_status_code: z.number().nullable(),
  last_error: z.string().nullable(),
  created_at: z.string(),
  delivered_at: z.string().nullable(),
});

export const webhookDeliveryDetailSchema = webhookDeliverySchema.extend({
  payload: z.unknown(),
  next_attempt_at: z.string().nullable(),
  replayed_from_delivery_id: z.string().nullable(),
});

export const suppressionSchema = z.object({
  object: z.literal("suppression"),
  email_address: z.string(),
  reason: serverEnum(SUPPRESSION_REASONS),
  scope: z.enum(SUPPRESSION_SCOPES),
  expires_at: z.string().nullable(),
  paused: z
    .boolean()
    .describe(
      "True while a soft-bounce pause holds automated mail to the address. Email a person writes from a mailbox is never paused.",
    ),
  paused_until: z
    .string()
    .nullable()
    .describe("When the pause ends; null when it is permanent or there is none."),
  created_at: z.string(),
  source: z.literal("suppression"),
});

export const newsletterOptoutSuppressionSchema = z.object({
  object: z.literal("suppression"),
  email_address: z.string(),
  reason: z.literal("unsubscribe"),
  scope: z.literal("marketing"),
  expires_at: z.null(),
  paused: z.literal(false),
  paused_until: z.null(),
  created_at: z.string(),
  source: z.literal("newsletter_optout"),
  newsletter_id: z
    .string()
    .nullable()
    .describe("The newsletter the reader unsubscribed from, when known."),
  test_send: z.boolean().describe("True when the opt-out came from a test send."),
});

// An entry from a source this build does not know keeps the fields every entry has.
const otherSuppressionEntrySchema = z.object({
  object: z.literal("suppression"),
  email_address: z.string(),
  reason: z.string(),
  scope: z.string(),
  expires_at: z.string().nullable(),
  paused: z.boolean().optional(),
  paused_until: z.string().nullable().optional(),
  created_at: z.string(),
  source: z.string(),
});

export const suppressionEntrySchema = z.union([
  suppressionSchema,
  newsletterOptoutSuppressionSchema,
  otherSuppressionEntrySchema,
]);

export const suppressionRemovalSchema = z.object({
  object: z.literal("suppression_removal"),
  email_address: z.string(),
  removed: z.literal(true),
  newsletter_optout_remains: z.literal(true),
  message: z.string(),
});

export const suppressionRemovalResultSchema = z.object({
  email_address: z.string(),
  outcome: serverEnum(SUPPRESSION_REMOVAL_OUTCOMES).describe(
    "removed: the suppression was removed. not_found: the address had neither a suppression nor an opt-out. skipped_consent_opt_out: the address only has a newsletter opt-out, which is never removed here. failed: an unexpected error on this address; retry it.",
  ),
  newsletter_optout_remains: z
    .boolean()
    .describe("True when the address has a newsletter opt-out, so newsletters stay blocked."),
});

const customerFieldValueSchema = z.union([z.string(), z.number(), z.boolean()]);

const customerIdentifierSchema = z.object({
  kind: z.enum(["email", "domain"]),
  value: z.string(),
});

export const customerSchema = z.object({
  object: z.literal("customer"),
  id: z.string(),
  name: z.string().nullable(),
  company: z.string().nullable(),
  notes: z.string().nullable(),
  service_level_id: z
    .string()
    .nullable()
    .describe("The reply time this customer gets. Null means the mailbox default."),
  fields: z.record(z.string(), customerFieldValueSchema),
  tags: z
    .array(z.string())
    .describe("Free-form labels such as vip, stored lowercase. Empty when the customer has none."),
  identifiers: z.array(customerIdentifierSchema),
  external_ids: z.array(
    z.object({ source: z.string(), external_id: z.string(), url: z.string().nullable() }),
  ),
  created_at: z.string(),
  updated_at: z.string(),
});

export const serviceLevelSchema = z.object({
  object: z.literal("service_level"),
  id: z.string(),
  name: z.string(),
  reply_target_minutes: z.number().int(),
  business_hours: z
    .object({
      time_zone: z.string(),
      days: z.array(z.object({ day: z.number().int(), start: z.string(), end: z.string() })),
    })
    .nullable(),
  position: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const customerFieldSchema = z.object({
  object: z.literal("customer_field"),
  id: z.string(),
  key: z.string(),
  label: z.string(),
  type: z.enum(["text", "number", "date", "url", "boolean"]),
  position: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const templateVariableSchema = z.object({
  key: z.string(),
  required: z.boolean(),
  fallback: z.string().nullable(),
});

export const templateSchema = z.object({
  object: z.literal("template"),
  id: z.string(),
  name: z.string(),
  subject: z.string(),
  html: z.string().nullable(),
  text: z.string().nullable(),
  fallbacks: z.record(z.string(), z.string()),
  variables: z.array(templateVariableSchema),
  published_version: z
    .number()
    .int()
    .nullable()
    .describe("The version a send uses. Null until the first publish."),
  has_unpublished_changes: z
    .boolean()
    .describe("True when the draft differs from the published version, or nothing is published."),
  created_at: z.string(),
  updated_at: z.string(),
});

export const templateVersionSchema = z.object({
  object: z.literal("template_version"),
  template_id: z.string(),
  version: z.number().int(),
  subject: z.string(),
  html: z.string().nullable(),
  text: z.string().nullable(),
  fallbacks: z.record(z.string(), z.string()),
  variables: z.array(templateVariableSchema),
  published_at: z.string(),
});

export const renderedTemplateSchema = z.object({
  object: z.literal("rendered_template"),
  template_id: z.string(),
  version: z.number().int().nullable().describe("The rendered version, or null for the draft."),
  subject: z.string(),
  html: z.string().nullable(),
  text: z.string().nullable(),
});

export const acknowledgmentSchema = z.object({
  ok: z.literal(true),
  id: z.string(),
});

export const searchDocsInputSchema = z.object({
  query: z.string().trim().min(1).max(200),
  limit: z.number().int().min(1).max(10).optional(),
});

export const docsSearchResultSchema = z.object({
  object: z.literal("docs_result"),
  title: z.string(),
  heading: z.string().nullable(),
  url: z.url(),
  text: z.string(),
});

export const searchDocsOutputSchema = z.object({
  object: z.literal("list"),
  data: z.array(docsSearchResultSchema),
});

export const statusOutputSchema = z.object({
  status: statusSchema,
  // Who this connection acts for. Left out when Shipmail cannot answer, so status stays usable as
  // a health check.
  organization_access: organizationAccessSchema.optional(),
  permissions: z
    .object({
      scopes: z.array(z.string()),
      constraints: z.object({
        mailbox_ids: z.array(z.string()).nullable(),
        domain_ids: z.array(z.string()).nullable(),
        audience_ids: z.array(z.string()).nullable(),
        resource_semantics: z.enum(["legacy-intersection", "union-v2"]),
        hold_external_sends: z
          .boolean()
          .describe("Sends to addresses outside the organization's domains are saved as drafts."),
      }),
    })
    .optional()
    .describe(
      "The credential's scopes and resource lists. A null list sets no limit of its own, but the other lists still apply: with legacy-intersection a mailbox must pass every list given, with union-v2 a mailbox in mailbox_ids or on a domain in domain_ids is enough.",
    ),
  limits: z
    .object({
      mailboxes: z.object({ used: z.number(), limit: z.number().nullable() }),
      monthly_sends: z.object({
        used: z.number(),
        limit: z.number().nullable(),
        resets_at: z.string().describe("Start of the next UTC calendar month."),
      }),
      daily_recipients: z.object({
        used: z.number(),
        limit: z.number().nullable(),
        resets_at: z.string().describe("Next 00:00 UTC."),
        throttled: z
          .boolean()
          .describe("Sending is throttled; limit is already the halved, throttled limit."),
      }),
    })
    .optional()
    .describe(
      "How much of the plan's mailbox, monthly send and daily recipient limits is used. A null limit means unlimited.",
    ),
  // Present only when the connection covers more than one organization. Use an id here as
  // organization_id on other tools.
  organizations: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
});
export const organizationAccessOutputSchema = z.object({ access: organizationAccessSchema });
export const organizationOutputSchema = z.object({ organization: organizationSchema });
export const organizationAiSettingsOutputSchema = z.object({
  ai_settings: organizationAiSettingsSchema,
});
export const domainOutputSchema = z.object({ domain: domainSchema });
export const domainDnsRecordsOutputSchema = z.object({ dns_records: domainDnsRecordSetSchema });
export const domainHealthOutputSchema = z.object({ health: domainHealthSchema });
export const mailboxOutputSchema = z.object({ mailbox: mailboxSchema });
export const mailboxDeliveryRoutingOutputSchema = z.object({
  delivery_routing: mailboxDeliveryRoutingSchema,
});
export const mailboxExportOutputSchema = z.object({ export: mailboxExportSchema });
export const createdMailboxAppPasswordOutputSchema = z.object({
  app_password: createdMailboxAppPasswordSchema,
});
export const mailboxAppPasswordsOutputSchema = z.object({
  app_passwords: z.object({
    object: z.literal("list"),
    data: z.array(mailboxAppPasswordSchema),
  }),
});
export const createdSmtpCredentialOutputSchema = z.object({
  smtp_credential: createdSmtpCredentialSchema,
});
export const dnsSetupLinkOutputSchema = z.object({ dns_setup_link: dnsSetupLinkSchema });
export const smtpCredentialsOutputSchema = z.object({
  smtp_credentials: z.object({
    object: z.literal("list"),
    data: z.array(smtpCredentialSchema),
  }),
});
export const transactionalDomainOutputSchema = z.object({
  transactional_domain: transactionalDomainSchema,
});
export const transactionalDomainsOutputSchema = z.object({
  transactional_domains: z.object({
    object: z.literal("list"),
    data: z.array(transactionalDomainSchema),
  }),
});
export const transactionalSenderOutputSchema = z.object({
  transactional_sender: transactionalSenderSchema,
});
export const transactionalSendersOutputSchema = z.object({
  transactional_senders: z.object({
    object: z.literal("list"),
    data: z.array(transactionalSenderSchema),
  }),
});
export const mailboxFolderOutputSchema = z.object({ folder: mailboxFolderSchema });
export const mailboxFoldersOutputSchema = z.object({ folders: mailboxFoldersSchema });
export const mailboxRulesOutputSchema = z.object({ rules: mailboxRulesSchema });
export const mailboxRuleOutputSchema = z.object({ rule: mailboxRuleSchema });
export const mailboxIdentitiesOutputSchema = z.object({ identities: mailboxIdentitiesSchema });
export const inboxMessageSummariesOutputSchema = z.object({
  inbox_messages: inboxMessageSummariesSchema,
});
export const inboxMessageOutputSchema = z.object({ inbox_message: inboxMessageDetailSchema });
export const inboxMessageRawOutputSchema = z.object({ raw_message: inboxMessageRawSchema });
export const inboxMessageSecurityReviewOutputSchema = z.object({
  security_review: z.object({
    object: z.literal("inbox_message_security_review"),
    mailbox_id: z.string(),
    message_id: z.string(),
    security: inboxMessageSecuritySchema,
  }),
});
export const inboxAttachmentContentOutputSchema = z.object({
  attachment: inboxAttachmentContentSchema,
});
export const inboxThreadsOutputSchema = z.object({ inbox_threads: inboxThreadsSchema });
export const inboxThreadOutputSchema = z.object({ inbox_thread: inboxThreadSchema });
export const inboxThreadAttentionOutputSchema = z.object({
  inbox_thread_attention: inboxThreadAttentionResultSchema,
});
export const inboxDraftOutputSchema = z.object({ inbox_draft: inboxDraftSchema });
export const inboxReplyDraftOutputSchema = z.object({ inbox_reply_draft: inboxReplyDraftSchema });
export const inboxReplyDraftWriteOutputSchema = z.object({
  inbox_reply_draft: inboxReplyDraftWriteSchema,
});
export const inboxReplyDraftListOutputSchema = z.object({
  inbox_reply_drafts: inboxReplyDraftListSchema,
});
export const inboxReplyDraftSendOutputSchema = z.object({
  inbox_reply_draft_send: inboxReplyDraftSendSchema,
});
export const replyScanOutputSchema = z.object({ reply_scan: replyScanSchema });
export const replyScanResultsOutputSchema = z.object({
  reply_scan_results: replyScanResultsSchema,
});
export const inboxMessageActionOutputSchema = z.object({
  inbox_message_action: inboxMessageActionSchema,
});
export const mailboxAliasOutputSchema = z.object({ alias: mailboxAliasSchema });
export const mailboxAliasListOutputSchema = z.object({ aliases: mailboxAliasListSchema });
export const mailboxForwardingOutputSchema = z.object({ forwarding: mailboxForwardingSchema });
export const mailboxForwardingListOutputSchema = z.object({
  forwarding: mailboxForwardingListSchema,
});
export const messageOutputSchema = z.object({ message: messageSchema });
export const heldMessageSchema = z.object({
  object: z.literal("held_message"),
  status: z.literal("held_for_review"),
  draft_id: z.string(),
  mailbox_id: z.string(),
  external_recipients: z.array(z.string()),
  // Optional so this package keeps working against a server that predates the fields.
  client_reference: z
    .string()
    .nullable()
    .optional()
    .describe(
      "Kept with the draft, with metadata and track_reply, and applied when a person sends it.",
    ),
  batch_id: z.string().nullable().optional(),
});
// A send or reply either went out (message) or, for a key that holds email to outside addresses
// for review, was saved as a draft and sent nothing (notice and held_message).
export const sendResultOutputSchema = z.object({
  notice: z
    .string()
    .optional()
    .describe("Present only when the email was held for review and not sent."),
  message: messageSchema.optional().describe("The sent message. Absent when held for review."),
  held_message: heldMessageSchema
    .optional()
    .describe("The draft saved for review instead of sending. Nothing was sent."),
});

const messageBatchItemErrorSchema = z.object({
  object: z.literal("error"),
  index: z.number().int().nonnegative(),
  status: z.number().int(),
  error: z.object({
    type: z.string(),
    message: z.string(),
    code: z.string().optional(),
    request_id: z.string().optional(),
  }),
});
// One entry per batch item, in request order: sent, held for review (nothing sent) or refused.
export const messageBatchOutputSchema = z.object({
  notice: z.string().describe("What happened to each item: sent, held for review, or refused."),
  batch_id: z.string(),
  data: z.array(z.union([messageSchema, heldMessageSchema, messageBatchItemErrorSchema])),
});

const calendarInvitationResponseValues = ["accepted", "tentative", "declined"] as const;

export const calendarInvitationResponseSchema = z.object({
  object: z.literal("invitation_response"),
  message_id: z.string(),
  response: z.enum(calendarInvitationResponseValues),
  replied: z
    .boolean()
    .describe(
      "Whether a reply reached the organizer. It is sent only when the organizer is the message's sender.",
    ),
  calendar_event_id: z.string().nullable(),
});

export const calendarInvitationResponseOutputSchema = z.object({
  invitation: calendarInvitationResponseSchema,
});

export const respondToInvitationInputSchema = z.object({
  id: idSchema.describe("msg_ ID of a received message with a calendar invitation."),
  response: z.enum(calendarInvitationResponseValues),
});
export const webhookOutputSchema = z.object({ webhook: webhookSchema });
export const webhookWithSecretOutputSchema = z.object({ webhook: webhookWithSecretSchema });
export const webhookSecretOutputSchema = z.object({
  secret: z.string(),
  previous_secret_expires_at: z.string(),
});
export const webhookTestOutputSchema = z.object({ event_id: z.string() });
export const verificationOutputSchema = z.object({ verification: domainVerificationSchema });
export const domainSearchOutputSchema = z.object({
  results: z.array(domainSearchResultSchema),
});
export const domainsOutputSchema = z.object({
  data: z.array(domainSchema),
  pagination: paginationSchema,
});
export const mailboxesOutputSchema = z.object({
  data: z.array(mailboxSchema),
  pagination: paginationSchema,
});
export const messagesOutputSchema = z.object({
  data: z.array(messageSchema),
  pagination: paginationSchema,
});
export const messageAnalyticsOutputSchema = z.object({
  data: z.array(messageAnalyticsSchema),
  pagination: paginationSchema.extend({
    snapshot_at: z.string(),
  }),
});
export const scheduledMessageOutputSchema = z.object({
  scheduled_message: scheduledMessageSchema,
});
export const scheduledMessagesOutputSchema = z.object({
  scheduled_messages: z.object({
    object: z.literal("scheduled_message_list"),
    data: z.array(scheduledMessageSchema),
    total: z.number().int().nonnegative(),
  }),
});
export const threadsOutputSchema = z.object({
  data: z.array(threadSchema),
  pagination: paginationSchema,
});
export const threadMessagesOutputSchema = messagesOutputSchema;
export const webhooksOutputSchema = z.object({
  data: z.array(webhookSchema),
  pagination: paginationSchema,
});
export const eventQueueOutputSchema = z.object({ event_queue: eventQueueSchema });
export const eventQueuesOutputSchema = z.object({
  data: z.array(eventQueueSchema),
  pagination: paginationSchema,
});
export const eventQueueEventsOutputSchema = z.object({
  data: z.array(webhookEventEnvelopeSchema),
  has_more: z.boolean(),
});
export const eventQueueAckOutputSchema = z.object({ acknowledged: z.number().int().nonnegative() });
export const membersOutputSchema = z.object({
  data: z.array(memberSchema),
  pagination: paginationSchema,
});
export const memberOutputSchema = z.object({ member: memberSchema });
export const invitationsOutputSchema = z.object({ data: z.array(invitationSchema) });
export const invitationOutputSchema = z.object({ invitation: invitationSchema });
export const webhookDeliveriesOutputSchema = z.object({
  data: z.array(webhookDeliverySchema),
  pagination: paginationSchema,
});
export const webhookDeliveryDetailOutputSchema = z.object({
  webhook_delivery: webhookDeliveryDetailSchema,
});
export const suppressionOutputSchema = z.object({ suppression: suppressionSchema });
export const suppressionsOutputSchema = z.object({
  data: z.array(suppressionEntrySchema),
  pagination: paginationSchema,
});
export const removeSuppressionOutputSchema = z.object({
  result: z.object({
    ok: z.literal(true),
    id: z.string(),
    newsletter_optout_remains: z
      .boolean()
      .describe(
        "True when the address also has a newsletter opt-out, which stays: newsletters remain blocked until the reader is resubscribed.",
      ),
    message: z.string().optional(),
  }),
});
export const removeSuppressionsBatchOutputSchema = z.object({
  results: z.array(suppressionRemovalResultSchema),
});
export const newsletterOptOutLiftSchema = z.object({
  object: z.literal("newsletter_opt_out_lift"),
  email_address: z.string(),
  consent_source: z.string(),
  consent_attested_at: z.string(),
  opted_out_at: z.string().describe("When the lifted opt-out was recorded."),
  newsletter_id: z
    .string()
    .nullable()
    .describe("The newsletter the reader had unsubscribed from, when known."),
});
export const newsletterOptOutLiftOutputSchema = z.object({ lift: newsletterOptOutLiftSchema });
export const customerOutputSchema = z.object({ customer: customerSchema });
export const customersOutputSchema = z.object({
  data: z.array(customerSchema),
  pagination: paginationSchema,
});
export const serviceLevelsOutputSchema = z.object({ data: z.array(serviceLevelSchema) });
export const customerFieldsOutputSchema = z.object({ data: z.array(customerFieldSchema) });
export const templateOutputSchema = z.object({ template: templateSchema });
export const templatesOutputSchema = z.object({
  data: z.array(templateSchema),
  pagination: paginationSchema,
});
export const templateVersionOutputSchema = z.object({ template_version: templateVersionSchema });
export const templateVersionsOutputSchema = z.object({
  data: z.array(templateVersionSchema),
  pagination: paginationSchema,
});
export const renderedTemplateOutputSchema = z.object({
  rendered_template: renderedTemplateSchema,
});
export const acknowledgmentOutputSchema = z.object({ result: acknowledgmentSchema });

export const listDomainsInputSchema = paginationInputSchema;
export const getByIdInputSchema = z.object({ id: idSchema });
export const idempotentByIdInputSchema = z.object({
  id: idSchema,
  idempotency_key: idempotencyKeySchema,
});

export const createMailboxImportInputSchema = z.object({
  id: idSchema,
  provider: z
    .enum([
      "gmail",
      "yahoo",
      "aol",
      "icloud",
      "fastmail",
      "zoho",
      "titan",
      "namecheap",
      "migadu",
      "purelymail",
      "gmx",
      "mail_com",
      "mailbox_org",
      "mxroute",
      "infomaniak",
      "ovh",
      "gandi",
      "imap",
    ])
    .describe("Outlook imports need the dashboard's Microsoft sign-in."),
  email: z.string().min(3).max(320),
  password: z.string().min(1).max(1024).describe("App, device or IMAP password."),
  host: z
    .string()
    .min(1)
    .max(253)
    .optional()
    .describe("Required for imap and mxroute; overrides Titan or OVHcloud."),
  port: z
    .number()
    .int()
    .min(1)
    .max(65535)
    .optional()
    .describe("For imap, mxroute, Titan and OVHcloud overrides."),
  range: z.enum(["all", "12m", "3m", "1m"]).optional().describe("Defaults to all."),
  include_spam: z.boolean().optional(),
  include_trash: z.boolean().optional(),
  keep_fetching: z
    .boolean()
    .optional()
    .describe("Then copy new mail every 15 minutes until shipmail_stop_import_sync."),
});

export const importScopedInputSchema = z.object({
  id: idSchema,
  import_id: z.string().min(1),
});

export const restoreMailboxImportInputSchema = importScopedInputSchema.extend({
  file_ids: z
    .array(z.string().min(1))
    .max(20)
    .describe("Replacement file IDs from createMailboxImportUpload."),
});

export const mailboxExportScopedInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  export_id: idSchema,
});

const importCountsSchema = z.object({
  found: z.number(),
  imported: z.number(),
  undone: z.number(),
  duplicates_skipped: z.number(),
  oversize_skipped: z.number(),
  failed: z.number(),
  contacts_imported: z.number(),
});

const importFolderSchema = z.object({
  source_folder: z.string(),
  target_folder: z.string().nullable(),
  role: z.string().nullable(),
  // "skipped": the source server refused the folder; the import finished without it.
  state: z.enum(["pending", "importing", "completed", "failed", "skipped"]),
  found: z.number(),
  imported: z.number(),
  duplicates: z.number(),
  oversize: z.number(),
  failed: z.number(),
});

export const importSchema = z.object({
  object: z.literal("import"),
  id: z.string(),
  mailbox_id: z.string(),
  kind: z.enum(["imap", "file"]),
  provider: z.string(),
  source_address: z.string().nullable(),
  status: z.enum([
    "queued",
    "running",
    "paused_throttle",
    "paused_quota",
    "syncing",
    "paused_auth",
    "completed",
    "failed",
    "cancelled",
    "undo_queued",
    "undoing",
    "undone",
    "undo_failed",
  ]),
  status_detail: z.string().nullable(),
  error: z.string().nullable(),
  resume_at: z.string().nullable(),
  keep_fetching: z.boolean().optional(),
  last_sync_at: z.string().nullable().optional(),
  counts: importCountsSchema,
  bytes: z.object({ total: z.number(), imported: z.number() }),
  created_at: z.string(),
  started_at: z.string().nullable(),
  completed_at: z.string().nullable(),
  folders: z.array(importFolderSchema).optional(),
  source_retention: z
    .object({
      state: z.enum(["available", "missing", "expired", "deleted", "not_applicable"]),
      expires_at: z.string().nullable(),
      deleted_at: z.string().nullable(),
    })
    .optional(),
});

export const importOutputSchema = z.object({ import: importSchema });
export const importsOutputSchema = z.object({
  imports: z.object({
    object: z.literal("imports"),
    mailbox_id: z.string(),
    data: z.array(importSchema),
  }),
});
export const createDomainInputSchema = z.object({
  name: domainNameSchema,
  idempotency_key: idempotencyKeySchema,
});
export const updateDomainInputSchema = z.object({
  id: idSchema,
  catch_all_mailbox_id: idSchema
    .nullable()
    .optional()
    .describe("Active mailbox in this organization, any domain. null clears it."),
  public_name: z.string().trim().max(80).nullable().optional(),
  idempotency_key: idempotencyKeySchema,
});
export const searchDomainsInputSchema = z.object({
  keyword: noControlString(253, "keyword").min(1),
});

export const listMailboxesInputSchema = paginationInputSchema.extend({
  domain_id: idSchema.optional(),
});
export const createMailboxInputSchema = z
  .object({
    domain_id: idSchema,
    address: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-zA-Z0-9]([a-zA-Z0-9._-]*[a-zA-Z0-9])?$/),
    password: z
      .string()
      .min(8)
      .max(128)
      .refine((value) => /[a-z]/.test(value), "Password must include a lowercase letter.")
      .refine((value) => /[A-Z]/.test(value), "Password must include an uppercase letter.")
      .refine((value) => /[0-9]/.test(value), "Password must include a number.")
      .refine(
        (value) => !COMMON_MAILBOX_PASSWORDS.has(value.toLowerCase()),
        "This password is too common. Choose something stronger.",
      )
      .optional(),
    generate_password: z.literal(true).optional(),
    display_name: recipientNameSchema.max(128).optional(),
    idempotency_key: idempotencyKeySchema,
  })
  .superRefine((value, ctx) => {
    if (Boolean(value.password) === Boolean(value.generate_password)) {
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message: "Provide password or set generate_password to true, but not both.",
      });
    }
  });
export const updateMailboxInputSchema = z
  .object({
    id: idSchema,
    display_name: recipientNameSchema.max(200).nullable().optional().describe("null clears it."),
    agent_security_hold: z
      .boolean()
      .optional()
      .describe("Hold flagged or unscannable content from non-review API credentials."),
    idempotency_key: idempotencyKeySchema,
  })
  .refine((value) => value.display_name !== undefined || value.agent_security_hold !== undefined, {
    message: "Provide display_name or agent_security_hold.",
  });
const appPasswordCidrInputSchema = z.union([
  z.cidrv4("Must be a valid IPv4 CIDR range."),
  z.cidrv6("Must be a valid IPv6 CIDR range."),
]);
export const createMailboxAppPasswordInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  name: noControlString(100, "name").trim().min(1),
  expires_at: z.iso
    .datetime({ offset: true })
    .nullable()
    .optional()
    .describe("Up to one year ahead. Null never expires. Default: 90 days."),
  allowed_cidrs: z.array(appPasswordCidrInputSchema).max(20).optional(),
});
export const revokeMailboxAppPasswordInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  app_password_id: idSchema,
});
export const listSmtpCredentialsInputSchema = z.object({
  from: emailSchema
    .optional()
    .describe("Transactional sender address. Lists only its credentials."),
});
export const createSmtpCredentialInputSchema = z.object({
  from: emailSchema.describe("A transactional sender address of the organization."),
  name: noControlString(64, "name").trim().min(1),
});
export const revokeSmtpCredentialInputSchema = z.object({
  id: idSchema,
});
const transactionalDomainIdSchema = z
  .string()
  .regex(
    /^txdom_[0-9a-z]{24}$/,
    "Transactional domain ID must look like txdom_ plus 24 characters.",
  );
const transactionalSenderIdSchema = z
  .string()
  .regex(
    /^txbind_[0-9a-z]{24}$/,
    "Transactional sender ID must look like txbind_ plus 24 characters.",
  );
const transactionalMailboxIdSchema = z
  .uuid("mailbox_id must be a mailbox UUID.")
  .describe("Controls access and receives replies unless another reply address is set.");
export const listTransactionalDomainsInputSchema = z.object({});
export const createTransactionalDomainInputSchema = z.object({
  root_domain: domainNameSchema.describe(
    "Your domain, including one hosted elsewhere. Verify external sending names by TXT.",
  ),
  subdomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(?!-)[a-z0-9-]{1,63}(?<!-)$/, "subdomain must be one DNS label, such as mail.")
    .describe("One DNS label, such as mail for mail.example.com."),
  idempotency_key: idempotencyKeySchema,
});
export const getTransactionalDomainInputSchema = z.object({ id: transactionalDomainIdSchema });
export const transactionalDomainByIdInputSchema = z.object({
  id: transactionalDomainIdSchema,
  idempotency_key: idempotencyKeySchema,
});
export const listTransactionalSendersInputSchema = z.object({
  domain_id: transactionalDomainIdSchema.optional().describe("Lists only this domain's senders."),
});
export const createTransactionalSenderInputSchema = z.object({
  domain_id: transactionalDomainIdSchema.describe("A verified transactional domain."),
  mailbox_id: transactionalMailboxIdSchema.optional(),
  reply_to: z
    .email()
    .max(254)
    .optional()
    .describe("Default reply address. Required without a hosted mailbox."),
  local_part: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^(?!.*\.\.)[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?$/,
      "local_part must be the part before @, such as hello.",
    )
    .describe("hello sends from hello@mail.example.com."),
  display_name: noControlString(100, "display_name")
    .trim()
    .min(1)
    .describe("Name recipients see, such as Acme."),
  idempotency_key: idempotencyKeySchema,
});
export const getTransactionalSenderInputSchema = z.object({ id: transactionalSenderIdSchema });
export const updateOrganizationInputSchema = z.object({
  default_timezone: z
    .string()
    .min(1)
    .max(64)
    .nullable()
    .describe("IANA time zone such as Europe/Paris, or null to clear it so Etc/UTC applies."),
  idempotency_key: idempotencyKeySchema,
});

export const updateOrganizationAiSettingsInputSchema = z.object({
  models_enabled: z.boolean().describe("Turn AI features on or off."),
  idempotency_key: idempotencyKeySchema,
});

export const updateTransactionalSenderInputSchema = z
  .object({
    id: transactionalSenderIdSchema,
    state: z.enum(["active", "disabled"] as const).optional(),
    mailbox_id: transactionalMailboxIdSchema.optional(),
    reply_to: z.email().max(254).optional(),
    refuse_disposable: z
      .boolean()
      .optional()
      .describe("Refuse recipients on throwaway email domains."),
    idempotency_key: idempotencyKeySchema,
  })
  .refine(
    (value) =>
      value.state !== undefined ||
      value.mailbox_id !== undefined ||
      value.reply_to !== undefined ||
      value.refuse_disposable !== undefined,
    { message: "Provide state, mailbox_id, reply_to or refuse_disposable." },
  );
export const createMailboxFolderInputSchema = z.object({
  id: idSchema,
  name: folderNameSchema,
  parent_id: folderIdSchema.nullable().describe("null creates a root folder."),
  idempotency_key: idempotencyKeySchema,
});
export const updateMailboxFolderInputSchema = z.object({
  id: idSchema,
  folder_id: folderIdSchema,
  name: folderNameSchema,
  idempotency_key: idempotencyKeySchema,
});
export const deleteMailboxFolderInputSchema = z.object({
  id: idSchema,
  folder_id: folderIdSchema,
});
export const getMailboxRuleInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  rule_id: z.uuid("Rule ID must be a UUID."),
});
export const createMailboxRuleInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  name: noControlString(120, "name").trim().min(1).describe("Unique within the mailbox."),
  enabled: z.boolean().default(true),
  match_mode: z.enum(MAILBOX_RULE_MATCH_MODES).default("all"),
  stop: z.boolean().default(false).describe("Skip later rules after a match."),
  conditions: z.array(mailboxRuleConditionSchema).min(1).max(10),
  actions: z
    .array(mailboxRuleActionSchema)
    .min(1)
    .max(5)
    .describe(
      "assign needs a member_id with mailbox access and applies once, to a new conversation.",
    ),
  position: z.number().int().min(0).optional().describe("Insert index. Defaults to the end."),
  idempotency_key: idempotencyKeySchema,
});
export const updateMailboxRuleInputSchema = z
  .object({
    id: idSchema.describe("Mailbox ID."),
    rule_id: z.uuid("Rule ID must be a UUID."),
    name: noControlString(120, "name").trim().min(1).optional(),
    enabled: z.boolean().optional(),
    match_mode: z.enum(MAILBOX_RULE_MATCH_MODES).optional(),
    stop: z.boolean().optional(),
    conditions: z.array(mailboxRuleConditionSchema).min(1).max(10).optional(),
    actions: z.array(mailboxRuleActionSchema).min(1).max(5).optional(),
    position: z.number().int().min(0).optional(),
    expected_position: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Conflict when the rule's position differs."),
    idempotency_key: idempotencyKeySchema,
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.enabled !== undefined ||
      value.match_mode !== undefined ||
      value.stop !== undefined ||
      value.conditions !== undefined ||
      value.actions !== undefined ||
      value.position !== undefined,
    { message: "Provide at least one field to update." },
  );
export const deleteMailboxRuleInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  rule_id: z.uuid("Rule ID must be a UUID."),
  expected_position: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Conflict when the rule's position differs."),
});
export const resetPasswordInputSchema = z.object({
  id: idSchema,
  password: z
    .string()
    .min(8)
    .max(128)
    .refine((value) => /[a-z]/.test(value), "Password must include a lowercase letter.")
    .refine((value) => /[A-Z]/.test(value), "Password must include an uppercase letter.")
    .refine((value) => /[0-9]/.test(value), "Password must include a number."),
  idempotency_key: idempotencyKeySchema,
});
export const createMailboxForwardingInputSchema = z.object({
  id: idSchema,
  destination: emailSchema,
  sender: emailSchema.nullable().optional(),
  recipient: emailSchema.nullable().optional(),
  rules_only: z
    .boolean()
    .optional()
    .describe("Only inbox rule forward actions send here. Not with sender or recipient."),
  skip_automated: z
    .boolean()
    .optional()
    .describe(
      "Keep bounces and auto-replies instead of forwarding. Default true when new; omitted keeps the setting. Changing only this needs no new confirmation.",
    ),
  idempotency_key: idempotencyKeySchema,
});
export const createMailboxAliasInputSchema = z.object({
  id: idSchema,
  address: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9._-]*[a-zA-Z0-9])?$/)
    .describe("Local part, such as sales."),
  domain_id: idSchema.optional().describe("Defaults to the mailbox's domain."),
  idempotency_key: idempotencyKeySchema,
});
export const deleteMailboxAliasInputSchema = z.object({
  id: idSchema,
  alias_id: idSchema,
});
export const deleteMailboxForwardingInputSchema = z.object({
  id: idSchema,
  forwarding_id: idSchema,
});
export const autoReplyInputSchema = z
  .object({
    id: idSchema,
    enabled: z.boolean(),
    subject: noControlString(998, "subject").nullable().optional(),
    body: noControlString(5000, "body").nullable().optional(),
    from_date: z.iso.datetime({ offset: true }).nullable().optional(),
    to_date: z.iso.datetime({ offset: true }).nullable().optional(),
    idempotency_key: idempotencyKeySchema,
  })
  .refine((value) => !value.enabled || Boolean(value.body && value.body.trim().length > 0), {
    message: "body is required when enabling auto-reply.",
  });

export const updateMailboxDeliveryRoutingInputSchema = z
  .discriminatedUnion("mode", [
    z.object({
      id: idSchema,
      mode: z.literal("keep"),
      idempotency_key: idempotencyKeySchema,
    }),
    z.object({
      id: idSchema,
      mode: z.literal("fixed"),
      destination_mailbox_id: idSchema,
      fallback_mailbox_id: idSchema,
      idempotency_key: idempotencyKeySchema,
    }),
    z.object({
      id: idSchema,
      mode: z.literal("round_robin"),
      destination_mailbox_ids: z.array(idSchema).min(2).max(100),
      fallback_mailbox_id: idSchema,
      idempotency_key: idempotencyKeySchema,
    }),
  ])
  .superRefine((value, context) => {
    const overlaps =
      value.mode === "fixed"
        ? value.destination_mailbox_id === value.fallback_mailbox_id
        : value.mode === "round_robin"
          ? value.destination_mailbox_ids.includes(value.fallback_mailbox_id)
          : false;
    if (overlaps && value.mode !== "keep" && value.fallback_mailbox_id !== value.id) {
      context.addIssue({
        code: "custom",
        path: ["fallback_mailbox_id"],
        message: "Only the source mailbox can be both a destination and the fallback.",
      });
    }
  });

export const listMailboxInboxMessagesInputSchema = z
  .object({
    id: idSchema.describe("Mailbox ID."),
    folder_id: folderIdSchema.optional(),
    folder_role: z.enum(SYSTEM_FOLDER_NAMES).optional(),
    search_text: noControlString(500, "search_text").optional(),
    from: noControlString(500, "from").optional().describe("From name or address."),
    to: noControlString(500, "to")
      .optional()
      .describe("To name or address. Cc and Bcc are not searched."),
    subject: noControlString(500, "subject").optional(),
    has_attachment: z.boolean().optional(),
    cursor: z.string().optional(),
    after: z.iso.datetime({ offset: true }).optional(),
    before: z.iso.datetime({ offset: true }).optional(),
    limit: z.number().int().min(1).max(100).default(50),
    has_keyword: z.enum(JMAP_KEYWORDS).optional(),
    not_keyword: z.enum(JMAP_KEYWORDS).optional(),
    unread: z
      .boolean()
      .optional()
      .describe("true: no $seen. Per-person mailboxes use the team's read state."),
  })
  .refine((value) => !(value.folder_id && value.folder_role), {
    message: "Use either folder_id or folder_role, not both.",
  });

export const getMailboxInboxMessageInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  message_id: inboxMessageIdSchema,
});

export const releaseMailboxInboxMessageSecurityInputSchema =
  getMailboxInboxMessageInputSchema.extend({
    decision: z.literal("release"),
    reason: noControlString(1_000, "reason").trim().min(1),
    expected_content_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  });

export const readMailboxInboxAttachmentInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  message_id: inboxMessageIdSchema,
  part_id: noControlString(256, "part_id").min(1).describe("From the inbox message."),
});

export const readMailboxInboxMessageRawInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  message_id: inboxMessageIdSchema,
});

export const listMailboxInboxThreadsInputSchema = z
  .object({
    id: idSchema.describe("Mailbox ID."),
    attention_state: attentionStatesInputSchema
      .optional()
      .describe("Defaults to needs_reply, or every state when unread is true."),
    unread: z
      .boolean()
      .optional()
      .describe(
        "true: has an unread Inbox message. Per-person mailboxes use the team's read state.",
      ),
    sort_by: z
      .enum(["attention_since", "last_message_at"] as const)
      .optional()
      .describe("Defaults to attention_since; omit with a cursor."),
    order: z
      .enum(["asc", "desc"] as const)
      .optional()
      .describe("Defaults to asc; omit with a cursor."),
    ...attentionWindowInputShape,
    cursor: z.string().optional(),
    limit: z.number().int().min(1).max(100).default(50),
  })
  .refine(afterPrecedesBefore, AFTER_PRECEDES_BEFORE);

export const getMailboxInboxThreadInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  thread_id: noControlString(256, "thread_id")
    .min(1)
    .describe("Conversation ID or mail server thread ID."),
});

export const updateInboxThreadAttentionInputSchema = z
  .object({
    id: idSchema.describe("Mailbox ID."),
    thread_id: noControlString(256, "thread_id").min(1),
    done: z.boolean().optional(),
    track_reply: z
      .boolean()
      .optional()
      .describe(
        "Track whether the conversation is waiting on a reply (waiting_on_them). Requires at least one outbound message in the thread.",
      ),
    follow_up_at: z.iso.datetime({ offset: true }).nullable().optional(),
    assigned_member_id: noControlString(256, "assigned_member_id")
      .min(1)
      .nullable()
      .optional()
      .describe("From the members list, with mailbox access; null unassigns. Send it alone."),
    expected_version: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Required with done, track_reply or follow_up_at."),
    idempotency_key: idempotencyKeySchema,
  })
  .refine(
    (value) =>
      value.assigned_member_id === undefined
        ? (value.done !== undefined ||
            value.track_reply !== undefined ||
            value.follow_up_at !== undefined) &&
          value.expected_version !== undefined
        : value.done === undefined &&
          value.track_reply === undefined &&
          value.follow_up_at === undefined &&
          value.expected_version === undefined,
    {
      message:
        "Provide done, track_reply or follow_up_at with expected_version, or assigned_member_id alone.",
    },
  )
  .refine((value) => !(value.done === true && value.track_reply === true), {
    message: "Cannot set both done: true and track_reply: true.",
  });

const draftSignatureSchema = z
  .boolean()
  .optional()
  .describe("True adds the mailbox signature. False omits it.");

export const createInboxDraftInputSchema = z
  .object({
    add_signature: draftSignatureSchema,
    id: idSchema.describe("Mailbox ID for the draft."),
    to: z.array(recipientInputSchema).min(1).max(50),
    cc: z.array(recipientInputSchema).max(50).optional(),
    bcc: z.array(recipientInputSchema).max(50).optional(),
    subject: noControlString(998, "subject").optional(),
    text: z.string().max(256_000).optional(),
    html: z.string().max(512_000).optional(),
    staged_attachment_ids: z
      .array(z.string().regex(/^sat_[0-9a-z]+$/, "Invalid staged attachment ID."))
      .max(20)
      .optional()
      .describe("From shipmail_prepare_staged_attachment_upload."),
    idempotency_key: idempotencyKeySchema,
  })
  .strict()
  .refine((value) => Boolean(value.text || value.html), {
    message: "At least one of html or text is required.",
  })
  .refine((value) => value.to.length + (value.cc?.length ?? 0) + (value.bcc?.length ?? 0) <= 50, {
    message: "Total recipients (to + cc + bcc) must not exceed 50.",
  });

const draftAttachmentSelectionSchema = z
  .array(
    z.union([
      z.object({ id: z.string().min(1).max(1024) }).strict(),
      z
        .object({
          staged_attachment_id: z
            .string()
            .regex(/^sat_[0-9a-z]+$/, "Invalid staged attachment ID."),
        })
        .strict(),
    ]),
  )
  .max(20)
  .describe(
    "Replace files. {id} keeps a current file, {staged_attachment_id} adds one. [] clears all. Omit to keep. Max 25 MB.",
  );

export const getInboxDraftInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  draft_id: noControlString(256, "draft_id").min(1),
});

export const deleteInboxDraftInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  draft_id: noControlString(256, "draft_id").min(1),
  idempotency_key: idempotencyKeySchema,
});

export const updateInboxDraftInputSchema = z
  .object({
    add_signature: draftSignatureSchema,
    id: idSchema.describe("Mailbox ID."),
    draft_id: noControlString(256, "draft_id").min(1),
    to: z.array(recipientInputSchema).min(1).max(50).optional(),
    cc: z.array(recipientInputSchema).max(50).optional(),
    bcc: z.array(recipientInputSchema).max(50).optional(),
    subject: noControlString(998, "subject").optional(),
    text: z.string().max(256_000).optional(),
    html: z.string().max(512_000).optional(),
    attachments: draftAttachmentSelectionSchema.optional(),
    idempotency_key: idempotencyKeySchema,
  })
  .strict()
  .refine(
    (value) =>
      Boolean(value.to || value.cc || value.bcc || value.text || value.html) ||
      value.subject !== undefined ||
      value.add_signature !== undefined ||
      value.attachments !== undefined,
    { message: "Provide at least one field to change." },
  );

export const createInboxReplyDraftInputSchema = z
  .object({
    add_signature: draftSignatureSchema,
    id: idSchema.describe("Mailbox ID."),
    thread_id: noControlString(256, "thread_id").min(1),
    text: z.string().max(256_000).optional(),
    html: z.string().max(512_000).optional(),
    reply_mode: z.enum(["reply", "reply_all"] as const).default("reply"),
    quote_history: z
      .boolean()
      .default(false)
      .describe("true quotes the earlier message below your text when sent."),
    expected_version: z.number().int().min(0),
    staged_attachment_ids: z
      .array(z.string().regex(/^sat_[0-9a-z]+$/, "Invalid staged attachment ID."))
      .max(20)
      .optional()
      .describe("From shipmail_prepare_staged_attachment_upload."),
    idempotency_key: idempotencyKeySchema,
  })
  .refine((value) => Boolean(value.text || value.html), {
    message: "At least one of html or text is required.",
  });

export const listInboxReplyDraftsInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  thread_id: noControlString(256, "thread_id").min(1),
});

export const getInboxReplyDraftInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  thread_id: noControlString(256, "thread_id").min(1),
  draft_id: idSchema,
});

export const updateInboxReplyDraftInputSchema = z
  .object({
    add_signature: draftSignatureSchema,
    id: idSchema.describe("Mailbox ID."),
    thread_id: noControlString(256, "thread_id").min(1),
    draft_id: idSchema,
    text: z.string().max(256_000).optional(),
    html: z.string().max(512_000).optional(),
    attachments: draftAttachmentSelectionSchema.optional(),
    quote_history: z
      .boolean()
      .optional()
      .describe("A change makes an earlier content_sha256 stale."),
    idempotency_key: idempotencyKeySchema,
  })
  .strict()
  .refine(
    (value) =>
      Boolean(value.text || value.html) ||
      value.attachments !== undefined ||
      value.quote_history !== undefined ||
      value.add_signature !== undefined,
    { message: "Provide html, text, attachments, quote_history or add_signature." },
  );

export const deleteInboxReplyDraftInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  thread_id: noControlString(256, "thread_id").min(1),
  draft_id: idSchema,
  idempotency_key: idempotencyKeySchema,
});

const archiveAfterReplySchema = z
  .boolean()
  .optional()
  .describe("Archive the conversation once sent. Needs messages:write.");

export const sendInboxReplyDraftInputSchema = z.object({
  archive: archiveAfterReplySchema,
  id: idSchema.describe("Mailbox ID."),
  thread_id: noControlString(256, "thread_id").min(1),
  draft_id: idSchema,
  expected_content_sha256: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .optional()
    .describe("content_sha256 of the draft the user approved."),
  idempotency_key: idempotencyKeySchema,
});

export const createReplyScanInputSchema = z.object({
  mailbox_ids: z.array(idSchema).min(1).max(100),
  after: z.iso.datetime({ offset: true }),
  before: z.iso.datetime({ offset: true }).optional(),
  idempotency_key: idempotencyKeySchema,
});

export const getReplyScanInputSchema = z.object({ scan_id: idSchema });
export const listReplyScanResultsInputSchema = z.object({
  scan_id: idSchema,
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(50),
});

const addSignatureSchema = z
  .boolean()
  .optional()
  .describe(
    "Append the mailbox signature or, if absent, the company signature. A personal signature takes priority on a shared mailbox when sending for a person.",
  );

// MCP tools carry files as staged attachment ids only, never inline base64.
const replyAttachmentFields = {
  staged_attachment_ids: z
    .array(z.string().startsWith("sat_"))
    .max(20)
    .optional()
    .describe("From shipmail_prepare_staged_attachment_upload."),
};

const cancelIfRepliedInputSchema = z
  .boolean()
  .optional()
  .describe(
    "Cancel on a personal reply from a To or Cc recipient in this conversation that arrives after scheduling and is ingested before dispatch. Needs scheduled_at.",
  );

const TRACK_REPLY_DESCRIPTION =
  "true tracks the reply in Waiting; false untracks the conversation; omit to keep its tracking.";

const inboxReplyFields = {
  archive: archiveAfterReplySchema,
  to: z.array(recipientInputSchema).min(1).max(50),
  ...replyAttachmentFields,
  cc: z.array(recipientInputSchema).max(50).optional(),
  bcc: z.array(recipientInputSchema).max(50).optional(),
  html: z.string().max(512_000).optional(),
  text: z.string().max(256_000).optional(),
  client_reference: noControlString(255, "client_reference").min(1).optional(),
  metadata: messageMetadataSchema.optional(),
  source_rfc_message_id: sourceRfcMessageIdSchema.optional(),
  headers: outboundHeadersSchema.optional(),
  scheduled_at: z.iso.datetime({ offset: true }).optional(),
  cancel_if_replied: cancelIfRepliedInputSchema,
  track_reply: z.boolean().optional().describe(TRACK_REPLY_DESCRIPTION),
  add_signature: addSignatureSchema,
  idempotency_key: idempotencyKeySchema,
} as const;

export const replyToInboxMessageInputSchema = z
  .object({
    id: idSchema.describe("Mailbox ID."),
    message_id: inboxMessageIdSchema,
    ...inboxReplyFields,
  })
  .refine((value) => Boolean(value.html || value.text), {
    message: "At least one of html or text is required.",
  })
  .refine((value) => value.to.length + (value.cc?.length ?? 0) + (value.bcc?.length ?? 0) <= 50, {
    message: "Total recipients (to + cc + bcc) must not exceed 50.",
  });

export const replyToInboxThreadInputSchema = z
  .object({
    id: idSchema.describe("Mailbox ID."),
    thread_id: noControlString(256, "thread_id")
      .min(1)
      .describe("Conversation ID or mail server thread ID."),
    ...inboxReplyFields,
  })
  .refine((value) => Boolean(value.html || value.text), {
    message: "At least one of html or text is required.",
  })
  .refine((value) => value.to.length + (value.cc?.length ?? 0) + (value.bcc?.length ?? 0) <= 50, {
    message: "Total recipients (to + cc + bcc) must not exceed 50.",
  });

export const updateInboxMessageInputSchema = z
  .object({
    id: idSchema.describe("Mailbox ID."),
    message_id: inboxMessageIdSchema,
    read: z.boolean().optional(),
    starred: z.boolean().optional(),
    idempotency_key: idempotencyKeySchema,
  })
  .refine((value) => value.read !== undefined || value.starred !== undefined, {
    message: "Provide read or starred.",
  });

export const moveInboxMessageInputSchema = z
  .object({
    id: idSchema.describe("Mailbox ID."),
    message_id: inboxMessageIdSchema,
    from_folder_id: folderIdSchema.optional().describe("If known."),
    target_role: z.enum(["inbox", "archive", "junk", "trash"] as const).optional(),
    target_folder_id: folderIdSchema.optional(),
    idempotency_key: idempotencyKeySchema,
  })
  .refine((value) => Boolean(value.target_role) !== Boolean(value.target_folder_id), {
    message: "Use either target_role or target_folder_id.",
  });

export const deleteInboxMessageInputSchema = z.object({
  id: idSchema.describe("Mailbox ID."),
  message_id: inboxMessageIdSchema,
  idempotency_key: idempotencyKeySchema,
});

const messageBatchIdSchema = z
  .string()
  .max(100)
  .regex(/^msgb_[0-9a-z]+$/, "Invalid batch_id.")
  .describe("msgb_ ID from a batch send.");

export const listMessagesInputSchema = paginationInputSchema
  .extend({
    mailbox_id: idSchema.optional(),
    client_reference: noControlString(255, "client_reference").min(1).optional(),
    batch_id: messageBatchIdSchema.optional(),
  })
  .refine((value) => Boolean(value.mailbox_id || value.client_reference || value.batch_id), {
    message: "Provide mailbox_id, client_reference or batch_id.",
  });
export const listMessageAnalyticsInputSchema = paginationInputSchema
  .extend({
    updated_after: z.iso.datetime({ offset: true }).optional(),
    updated_before: z.iso.datetime({ offset: true }).optional(),
  })
  .refine(
    (value) =>
      !(value.updated_after && value.updated_before) ||
      new Date(value.updated_after).getTime() < new Date(value.updated_before).getTime(),
    {
      message: "updated_after must be earlier than updated_before.",
      path: ["updated_after"],
    },
  );
export const openAiFileInputSchema = z
  .object({
    // The component prefers a freshly minted host download URL and only falls back to this one.
    // It is model-supplied and therefore reachable by prompt injection, so it is constrained to
    // https here as well as by the widget CSP connect_domains allowlist.
    download_url: z
      .string()
      .max(4096)
      .refine((value) => {
        try {
          return new URL(value).protocol === "https:";
        } catch {
          return false;
        }
      }, "download_url must be an https URL."),
    file_id: z.string().min(1).max(512),
    mime_type: z.string().min(1).max(256).optional(),
    file_name: noControlString(256, "file_name").min(1).optional(),
  })
  .strict();
export const composeMessageWithFileInputSchema = z
  .object({
    mailbox_id: idSchema,
    to: z.array(recipientInputSchema).min(1).max(50),
    cc: z.array(recipientInputSchema).max(50).optional(),
    bcc: z.array(recipientInputSchema).max(50).optional(),
    reply_to: recipientInputSchema.optional(),
    subject: noControlString(998, "subject").min(1),
    html: z.string().max(512_000).optional(),
    text: z.string().max(256_000).optional(),
    in_reply_to: noControlString(998, "in_reply_to").optional(),
    references: z.array(noControlString(998, "references")).max(50).optional(),
    client_reference: noControlString(255, "client_reference").min(1).optional(),
    metadata: messageMetadataSchema.optional(),
    source_rfc_message_id: sourceRfcMessageIdSchema.optional(),
    headers: outboundHeadersSchema.optional(),
    scheduled_at: z.iso.datetime({ offset: true }).optional(),
    cancel_if_replied: cancelIfRepliedInputSchema,
    track_reply: z.boolean().optional().describe(TRACK_REPLY_DESCRIPTION),
    add_signature: addSignatureSchema,
    file: openAiFileInputSchema,
  })
  .strict()
  .refine((value) => Boolean(value.html || value.text), {
    message: "At least one of html or text is required.",
  });
export const attachmentComposerOutputSchema = z.object({
  ready: z.literal(true),
  filename: z.string(),
  scheduled: z.boolean(),
});
export const prepareStagedAttachmentUploadInputSchema = z
  .object({
    mailbox_id: idSchema.describe("Mailbox the upload is bound to."),
    filename: noControlString(256, "filename").min(1),
    content_type: noControlString(256, "content_type").min(1),
    size: z
      .number()
      .int()
      .min(1)
      .max(25 * 1024 * 1024),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
  })
  .strict();
export const stagedAttachmentUploadPreparationOutputSchema = z.object({
  prepared_upload: z.object({
    mailbox_id: z.string(),
    filename: z.string(),
    content_type: z.string(),
    size: z.number().int(),
    sha256: z.string(),
    upload_url: z.url(),
    upload_method: z.literal("POST"),
    expires_at: z.string(),
  }),
});
// --- Templates ---------------------------------------------------------------

const templateIdSchema = z
  .string()
  .regex(/^tpl_[A-Za-z0-9_-]{1,96}$/, "Template IDs start with tpl_.");
const templateVersionNumberSchema = z.number().int().min(1);
const templateFallbacksSchema = z
  .record(
    z.string().regex(/^[a-zA-Z0-9_]+$/, "Variable keys use only letters, digits and underscores."),
    z.string().max(10_000),
  )
  .refine((value) => Object.keys(value).length <= 200, {
    message: "At most 200 fallbacks.",
  })
  .describe(
    "Default per {{key}}; keys without one are required at send. Each key must appear in the template.",
  );
const templateVariableValuesSchema = z
  .record(z.string().max(200), z.union([z.string().max(512_000), z.number(), z.boolean()]))
  .refine((value) => Object.keys(value).length <= 200, {
    message: "At most 200 variables.",
  })
  .describe("Inserted as text: HTML-escaped in html, no line breaks in subject.");

export const listTemplatesInputSchema = paginationInputSchema;
export const templateByIdInputSchema = z.object({ id: templateIdSchema });
export const idempotentTemplateByIdInputSchema = z.object({
  id: templateIdSchema,
  idempotency_key: idempotencyKeySchema,
});
export const createTemplateInputSchema = z
  .object({
    name: noControlString(200, "name").trim().min(1),
    subject: noControlString(998, "subject").min(1).describe("May use {{key}} variables."),
    html: z.string().max(512_000).optional().describe("May use {{key}} variables."),
    text: z.string().max(256_000).optional().describe("May use {{key}} variables."),
    fallbacks: templateFallbacksSchema.optional(),
    publish: z.boolean().optional().describe("Also publish as version 1, usable at once."),
    idempotency_key: idempotencyKeySchema,
  })
  .strict()
  .refine((value) => Boolean(value.html || value.text), {
    message: "At least one of html or text is required.",
  });
export const updateTemplateInputSchema = z
  .object({
    id: templateIdSchema,
    name: noControlString(200, "name").trim().min(1).optional(),
    subject: noControlString(998, "subject").min(1).optional(),
    html: z
      .string()
      .max(512_000)
      .nullable()
      .optional()
      .describe("null removes it; html or text must remain."),
    text: z
      .string()
      .max(256_000)
      .nullable()
      .optional()
      .describe("null removes it; html or text must remain."),
    fallbacks: templateFallbacksSchema
      .optional()
      .describe("Replaces all fallbacks; {} removes them."),
    idempotency_key: idempotencyKeySchema,
  })
  .strict()
  .refine(
    (value) =>
      value.name !== undefined ||
      value.subject !== undefined ||
      value.html !== undefined ||
      value.text !== undefined ||
      value.fallbacks !== undefined,
    { message: "Provide at least one template field to update." },
  );
export const previewTemplateInputSchema = z
  .object({
    id: templateIdSchema,
    variables: templateVariableValuesSchema.optional(),
    version: templateVersionNumberSchema
      .optional()
      .describe("Published version to render. Omit for the draft."),
  })
  .strict();
export const listTemplateVersionsInputSchema = paginationInputSchema.extend({
  id: templateIdSchema,
});
export const templateVersionInputSchema = z.object({
  id: templateIdSchema,
  version: templateVersionNumberSchema,
});
export const restoreTemplateVersionInputSchema = templateVersionInputSchema.extend({
  idempotency_key: idempotencyKeySchema,
});
const sendMessageTemplateInputSchema = z
  .object({
    id: templateIdSchema,
    version: templateVersionNumberSchema.optional().describe("Omit to send the published version."),
    variables: templateVariableValuesSchema.optional(),
  })
  .strict()
  .describe("Stored template in place of subject, html and text, with every required variable.");

const sendMessageFieldsSchema = z.object({
  mailbox_id: idSchema,
  to: z.array(recipientInputSchema).min(1).max(50),
  cc: z.array(recipientInputSchema).max(50).optional(),
  bcc: z.array(recipientInputSchema).max(50).optional(),
  reply_to: recipientInputSchema.optional(),
  subject: noControlString(998, "subject")
    .min(1)
    .optional()
    .describe("Required unless template is set."),
  html: z.string().max(512_000).optional().describe("Omit when template is set."),
  text: z.string().max(256_000).optional().describe("Omit when template is set."),
  template: sendMessageTemplateInputSchema.optional(),
  verification_code: z
    .strictObject({
      code: z.string().regex(/^[A-Za-z0-9]{4,12}$/),
      origin: z.string().max(998),
    })
    .optional()
    .describe(
      "Adds OTP-Token for the HTTPS origin where the code is entered. Include the code in each body. Returns 403 external_send_requires_review if the key must hold this send.",
    ),
  in_reply_to: noControlString(998, "in_reply_to").optional(),
  references: z.array(noControlString(998, "references")).max(50).optional(),
  staged_attachment_ids: z
    .array(z.string().regex(/^sat_[0-9a-z]+$/, "Invalid staged attachment ID."))
    .max(20)
    .optional()
    .describe("From shipmail_prepare_staged_attachment_upload."),
  client_reference: noControlString(255, "client_reference").min(1).optional(),
  metadata: messageMetadataSchema.optional(),
  source_rfc_message_id: sourceRfcMessageIdSchema.optional(),
  headers: outboundHeadersSchema.optional(),
  scheduled_at: z.iso.datetime({ offset: true }).optional(),
  cancel_if_replied: cancelIfRepliedInputSchema,
  track_reply: z.boolean().optional().describe(TRACK_REPLY_DESCRIPTION),
  add_signature: addSignatureSchema,
  sandbox_outcome: z.enum(["delivered", "bounced", "complained"] as const).optional(),
});

type SendMessageBodyFields = {
  readonly template?: unknown;
  readonly subject?: string | undefined;
  readonly html?: string | undefined;
  readonly text?: string | undefined;
};

function refineSendMessageBody<T extends z.ZodType<SendMessageBodyFields>>(schema: T) {
  return schema
    .refine(
      (value) =>
        value.template === undefined ||
        (value.subject === undefined && value.html === undefined && value.text === undefined),
      { message: "A send with a template must not include subject, html or text." },
    )
    .refine((value) => value.template !== undefined || value.subject !== undefined, {
      message: "subject is required unless template is set.",
    })
    .refine((value) => value.template !== undefined || Boolean(value.html || value.text), {
      message: "At least one of html or text is required.",
    });
}

export const sendMessageInputSchema = refineSendMessageBody(
  sendMessageFieldsSchema.extend({ idempotency_key: idempotencyKeySchema }).strict(),
);

// One item of a batch: a send body without its own idempotency key. The batch key covers every
// item, and the server derives each item's key from it.
const sendMessageBatchItemInputSchema = refineSendMessageBody(sendMessageFieldsSchema.strict());

export const sendMessageBatchInputSchema = z
  .object({
    messages: z
      .array(sendMessageBatchItemInputSchema)
      .min(1)
      .max(MAX_MESSAGE_BATCH_SIZE)
      .describe("Each a single-send body without idempotency_key."),
    idempotency_key: idempotencyKeySchema,
  })
  .strict();
export const listScheduledMessagesInputSchema = z.object({
  include_held: z.boolean().default(false),
  include_cancelled: z.boolean().optional(),
  search: noControlString(200, "search").optional(),
  limit: z.number().int().min(1).max(200).default(100),
});
export const getScheduledMessageInputSchema = z.object({
  id: idSchema,
});
export const updateScheduledMessageInputSchema = z
  .object({
    id: idSchema,
    to: z.array(recipientInputSchema).min(1).max(50).optional(),
    cc: z.array(recipientInputSchema).max(50).optional(),
    bcc: z.array(recipientInputSchema).max(50).optional(),
    subject: noControlString(998, "subject").min(1).optional(),
    html: z.string().max(512_000).optional(),
    text: z.string().max(256_000).optional(),
    in_reply_to: noControlString(998, "in_reply_to").optional(),
    references: z.array(noControlString(998, "references")).max(50).optional(),
    staged_attachment_ids: z
      .array(z.string().regex(/^sat_[0-9a-z]+$/, "Invalid staged attachment ID."))
      .max(20)
      .optional(),
    scheduled_at: z.iso.datetime({ offset: true }).optional(),
    cancel_if_replied: z
      .boolean()
      .optional()
      .describe("Turn cancel on reply on or off. May be sent alone."),
    idempotency_key: idempotencyKeySchema,
  })
  .strict()
  .refine(
    ({ id: _id, idempotency_key: _key, cancel_if_replied, ...draft }) =>
      (draft.to !== undefined && draft.subject !== undefined && draft.scheduled_at !== undefined) ||
      (cancel_if_replied !== undefined &&
        Object.values(draft).every((field) => field === undefined)),
    "Provide cancel_if_replied alone, or provide to, subject and scheduled_at.",
  )
  // Omit both to keep the scheduled draft's stored body; sending either one
  // replaces the body as a unit.
  .refine(
    (value) =>
      (value.html === undefined && value.text === undefined) ||
      Boolean(value.html) ||
      Boolean(value.text),
    {
      message: "Provide a non-empty html or text, or omit both to keep the stored body.",
    },
  );
export const replyToMessageInputSchema = z
  .object({
    archive: archiveAfterReplySchema,
    id: idSchema.describe("Message ID to reply to."),
    to: z.array(recipientInputSchema).min(1).max(50),
    ...replyAttachmentFields,
    cc: z.array(recipientInputSchema).max(50).optional(),
    bcc: z.array(recipientInputSchema).max(50).optional(),
    html: z.string().max(512_000).optional(),
    text: z.string().max(256_000).optional(),
    client_reference: noControlString(255, "client_reference").min(1).optional(),
    metadata: messageMetadataSchema.optional(),
    source_rfc_message_id: sourceRfcMessageIdSchema.optional(),
    headers: outboundHeadersSchema.optional(),
    scheduled_at: z.iso.datetime({ offset: true }).optional(),
    cancel_if_replied: cancelIfRepliedInputSchema,
    track_reply: z.boolean().optional().describe(TRACK_REPLY_DESCRIPTION),
    add_signature: addSignatureSchema,
    sandbox_outcome: z.enum(["delivered", "bounced", "complained"] as const).optional(),
    idempotency_key: idempotencyKeySchema,
  })
  .refine((value) => Boolean(value.html || value.text), {
    message: "At least one of html or text is required.",
  })
  .refine((value) => value.to.length + (value.cc?.length ?? 0) + (value.bcc?.length ?? 0) <= 50, {
    message: "Total recipients (to + cc + bcc) must not exceed 50.",
  });

export const injectSandboxInboundInputSchema = z
  .object({
    id: idSchema.describe("Mailbox ID."),
    from: recipientInputSchema,
    to: z.array(recipientInputSchema).max(50).optional(),
    cc: z.array(recipientInputSchema).max(50).optional(),
    subject: noControlString(998, "subject").min(1),
    text: z.string().max(256_000).optional(),
    html: z.string().max(512_000).optional(),
    message_id: sourceRfcMessageIdSchema.optional(),
    in_reply_to: sourceRfcMessageIdSchema.optional(),
    references: z.array(sourceRfcMessageIdSchema).max(50).optional(),
    received_at: z.iso.datetime({ offset: true }).optional(),
    headers: outboundHeadersSchema.optional(),
    idempotency_key: idempotencyKeySchema,
  })
  .refine((value) => Boolean(value.html || value.text), {
    message: "At least one of html or text is required.",
  });

export const listThreadsInputSchema = paginationInputSchema
  .extend({
    mailbox_id: idSchema
      .optional()
      .describe("Required without batch_id. Omitted, spans every readable mailbox."),
    batch_id: messageBatchIdSchema
      .optional()
      .describe("Only conversations with a message from this batch."),
    attention_state: attentionStatesInputSchema
      .optional()
      .describe("waiting_on_them: you wrote last in a tracked conversation, no reply yet."),
    ...attentionWindowInputShape,
  })
  .refine((value) => Boolean(value.mailbox_id || value.batch_id), {
    message: "Provide mailbox_id or batch_id.",
  })
  .refine(afterPrecedesBefore, AFTER_PRECEDES_BEFORE);
export const getThreadInputSchema = paginationInputSchema.extend({
  id: idSchema,
  mailbox_id: idSchema,
});
export const replyToThreadInputSchema = z
  .object({
    archive: archiveAfterReplySchema,
    id: idSchema.describe("Thread ID to reply to."),
    mailbox_id: idSchema,
    to: z.array(recipientInputSchema).min(1).max(50),
    ...replyAttachmentFields,
    cc: z.array(recipientInputSchema).max(50).optional(),
    bcc: z.array(recipientInputSchema).max(50).optional(),
    html: z.string().max(512_000).optional(),
    text: z.string().max(256_000).optional(),
    client_reference: noControlString(255, "client_reference").min(1).optional(),
    metadata: messageMetadataSchema.optional(),
    source_rfc_message_id: sourceRfcMessageIdSchema.optional(),
    headers: outboundHeadersSchema.optional(),
    scheduled_at: z.iso.datetime({ offset: true }).optional(),
    cancel_if_replied: cancelIfRepliedInputSchema,
    track_reply: z.boolean().optional().describe(TRACK_REPLY_DESCRIPTION),
    add_signature: addSignatureSchema,
    sandbox_outcome: z.enum(["delivered", "bounced", "complained"] as const).optional(),
    idempotency_key: idempotencyKeySchema,
  })
  .refine((value) => Boolean(value.html || value.text), {
    message: "At least one of html or text is required.",
  })
  .refine((value) => value.to.length + (value.cc?.length ?? 0) + (value.bcc?.length ?? 0) <= 50, {
    message: "Total recipients (to + cc + bcc) must not exceed 50.",
  });

export const webhookEventSchema = z.enum(WEBHOOK_EVENT_TYPES);
export const webhookDeliveryStatusSchema = z.enum(WEBHOOK_DELIVERY_STATUSES);
export const listWebhooksInputSchema = paginationInputSchema;
export const listMembersInputSchema = paginationInputSchema;
export const inviteMemberInputSchema = z
  .object({
    email: emailSchema.describe(
      "Work or personal address to invite. A work-address invitee accepts with a personal account.",
    ),
    role: z.enum(INVITATION_ROLES),
    mailbox_access: z
      .enum(MEMBER_MAILBOX_ACCESS_SCOPES)
      .optional()
      .describe(
        "`selected` (the default) shares only mailbox_ids. `all` shares every mailbox, now and later.",
      ),
    mailbox_ids: z
      .array(idSchema)
      .max(100)
      .optional()
      .describe('Mailboxes to share for "selected" access. Ignored for "all".'),
    newsletter_role: z
      .literal("editor")
      .nullable()
      .optional()
      .describe("Set to editor to let a member edit newsletters. Only for the member role."),
    manage_only: z
      .boolean()
      .optional()
      .describe(
        "true invites an Admin as Manage only: sets up domains, mailboxes and settings, cannot read mail, needs no free seat. Only with role admin, no mailbox_ids, no all access and no newsletter_role.",
      ),
    idempotency_key: idempotencyKeySchema,
  })
  .refine((value) => value.newsletter_role !== "editor" || value.role === "member", {
    message: "newsletter_role editor is only for the member role.",
    path: ["newsletter_role"],
  })
  .refine(
    (value) =>
      value.manage_only !== true ||
      (value.role === "admin" &&
        value.mailbox_access !== "all" &&
        (value.mailbox_ids?.length ?? 0) === 0 &&
        !value.newsletter_role),
    {
      message: "manage_only is only for an admin with no mailboxes and no newsletter_role.",
      path: ["manage_only"],
    },
  );
export const memberMailboxAccessInputSchema = z.object({
  id: idSchema.describe("Member ID."),
  mailbox_id: idSchema.describe("Mailbox ID."),
});
const webhookScopeIdsInputSchema = z.array(idSchema).max(100).nullable();
const webhookAuthorizationInputSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[\x20-\x7E]+$/u, "authorization must contain only printable ASCII characters.");
const webhookStandardWebhooksSecretInputSchema = z
  .string()
  .regex(
    /^whsec_(?:[A-Za-z0-9+/]+={0,2}|[A-Za-z0-9_-]+)$/u,
    "standard_webhooks_secret must be whsec_ followed by the base64 key from the receiving service.",
  )
  .max(128);
export const createWebhookInputSchema = z.object({
  url: publicHttpsUrlSchema,
  events: z.array(webhookEventSchema).min(1).max(WEBHOOK_EVENT_TYPES.length),
  description: noControlString(500, "description").optional(),
  mailbox_ids: webhookScopeIdsInputSchema
    .optional()
    .describe("Plus mailboxes of domain_ids. Omit for all. Organization events always pass."),
  domain_ids: webhookScopeIdsInputSchema
    .optional()
    .describe("Only events of these domains and their mailboxes."),
  authorization: webhookAuthorizationInputSchema
    .optional()
    .describe('Sent as the Authorization header, such as "Bearer <key>". Write-only.'),
  standard_webhooks_secret: webhookStandardWebhooksSecretInputSchema
    .optional()
    .describe(
      "whsec_ secret from the receiver; deliveries get Standard Webhooks signatures. Write-only.",
    ),
  include_reply_text: z
    .boolean()
    .optional()
    .describe("Add reply_text, the sender's new text. Needs messages:read."),
  authenticated_senders_only: z
    .boolean()
    .optional()
    .describe(
      "Skip message.received when sender_authenticated is false. Use when an agent acts on mail.",
    ),
  allowed_senders: z
    .array(z.string().max(320))
    .max(100)
    .nullable()
    .optional()
    .describe(
      "message.received only from these addresses (jane@customer.com) or exact domains (customer.com), no wildcards. Omit or null for all.",
    ),
  idempotency_key: idempotencyKeySchema,
});
export const updateWebhookInputSchema = z
  .object({
    id: idSchema,
    url: publicHttpsUrlSchema.optional(),
    events: z.array(webhookEventSchema).min(1).max(WEBHOOK_EVENT_TYPES.length).optional(),
    description: noControlString(500, "description").nullable().optional(),
    active: z.boolean().optional(),
    mailbox_ids: webhookScopeIdsInputSchema
      .optional()
      .describe("Replaces the list. null or [] clears it."),
    domain_ids: webhookScopeIdsInputSchema
      .optional()
      .describe("Replaces the list. null or [] clears it."),
    authorization: webhookAuthorizationInputSchema
      .nullable()
      .optional()
      .describe("null removes it; omit keeps it. Write-only."),
    standard_webhooks_secret: webhookStandardWebhooksSecretInputSchema
      .nullable()
      .optional()
      .describe("null stops signing; omit keeps it. Write-only."),
    include_reply_text: z.boolean().optional().describe("On needs messages:read."),
    authenticated_senders_only: z
      .boolean()
      .optional()
      .describe("Skip message.received when sender_authenticated is false."),
    allowed_senders: z
      .array(z.string().max(320))
      .max(100)
      .nullable()
      .optional()
      .describe(
        "message.received only from these addresses (jane@customer.com) or exact domains (customer.com), no wildcards. Replaces the list; null or [] allows all; omit keeps it.",
      ),
    idempotency_key: idempotencyKeySchema,
  })
  .refine(
    (value) =>
      value.url !== undefined ||
      value.events !== undefined ||
      value.description !== undefined ||
      value.active !== undefined ||
      value.mailbox_ids !== undefined ||
      value.domain_ids !== undefined ||
      value.authorization !== undefined ||
      value.standard_webhooks_secret !== undefined ||
      value.include_reply_text !== undefined ||
      value.authenticated_senders_only !== undefined ||
      value.allowed_senders !== undefined,
    {
      message: "Provide at least one webhook field to update.",
    },
  );
export const listWebhookDeliveriesInputSchema = paginationInputSchema.extend({
  id: idSchema,
  status: webhookDeliveryStatusSchema.optional(),
  event_type: webhookEventSchema.optional(),
});
export const getWebhookDeliveryInputSchema = z.object({
  id: idSchema,
  delivery_id: idSchema,
});
export const replayWebhookDeliveryInputSchema = getWebhookDeliveryInputSchema.extend({
  idempotency_key: idempotencyKeySchema,
});

export const listEventQueuesInputSchema = paginationInputSchema;
export const createEventQueueInputSchema = z.object({
  events: z.array(webhookEventSchema).min(1).max(WEBHOOK_EVENT_TYPES.length),
  description: noControlString(500, "description").optional(),
  mailbox_ids: webhookScopeIdsInputSchema
    .optional()
    .describe("Plus mailboxes of domain_ids. Omit for all. Organization events always pass."),
  domain_ids: webhookScopeIdsInputSchema
    .optional()
    .describe("Only events of these domains and their mailboxes."),
  include_reply_text: z
    .boolean()
    .optional()
    .describe("Add reply_text, the sender's new text. Needs messages:read."),
  authenticated_senders_only: z
    .boolean()
    .optional()
    .describe("Skip message.received when sender_authenticated is false."),
  allowed_senders: z
    .array(z.string().max(320))
    .max(100)
    .nullable()
    .optional()
    .describe(
      "message.received only from these addresses (jane@customer.com) or exact domains (customer.com), no wildcards. Omit or null for all.",
    ),
  idempotency_key: idempotencyKeySchema,
});
export const listEventQueueEventsInputSchema = z.object({
  id: idSchema,
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Oldest unacknowledged first. Default 50."),
});
export const ackEventQueueEventsInputSchema = z.object({
  id: idSchema,
  event_ids: z
    .array(z.string().min(1).max(100))
    .min(1)
    .max(100)
    .describe("Unknown or already acknowledged IDs are ignored."),
});

export const listSuppressionsInputSchema = paginationInputSchema.extend({
  reason: z
    .enum(SUPPRESSION_LIST_REASONS)
    .optional()
    .describe("Only entries with this reason. unsubscribe: newsletter opt-outs."),
  scope: z.enum(SUPPRESSION_SCOPES).optional().describe("Only entries with this scope."),
  email: emailSchema.optional().describe("Only this exact address."),
});
export const addSuppressionInputSchema = z.object({
  email: emailSchema,
  scope: z
    .enum(CREATE_SUPPRESSION_SCOPES)
    .optional()
    .describe("all (default) blocks every send; marketing blocks newsletters only."),
});
export const removeSuppressionInputSchema = z.object({
  email: emailSchema,
});
export const removeSuppressionsBatchInputSchema = z.object({
  emails: z.array(emailSchema).min(1).max(500),
});

export const resubscribeNewsletterOptOutInputSchema = z.object({
  email: emailSchema,
  consent_source: z
    .string()
    .trim()
    .min(1, "consent_source is required.")
    .max(500)
    .describe("How the reader opted in again, such as a reply asking to rejoin."),
});

// --- Customers -----------------------------------------------------------------

const customerSourceSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]{0,31}$/, "source must be a lowercase slug such as hubspot.")
  .describe("Lowercase slug, such as hubspot.");

const customerProfileInputShape = {
  name: noControlString(200, "name").nullable().optional(),
  company: noControlString(200, "company").nullable().optional(),
  notes: z.string().max(10_000).nullable().optional(),
  service_level_id: idSchema
    .nullable()
    .optional()
    .describe("From shipmail_list_service_levels. null: mailbox default."),
  fields: z
    .record(z.string().max(64), customerFieldValueSchema)
    .optional()
    .describe("Keyed by field key. Replaces all values."),
  tags: z
    .array(z.string().max(200))
    .max(100)
    .optional()
    .describe("Replaces the list. Up to 20 tags of 1 to 32 characters, no commas."),
  identifiers: z
    .array(
      z.object({
        kind: z.enum(["email", "domain"]),
        value: noControlString(254, "value").min(1),
      }),
    )
    .max(50)
    .optional()
    .describe("Replaces the set. One owned by another customer is refused."),
};

const customerExternalIdsInputSchema = z
  .array(
    z.object({
      source: customerSourceSchema,
      external_id: noControlString(255, "external_id").min(1),
      url: z.string().max(2048).nullable().optional(),
    }),
  )
  .max(20)
  .optional()
  .describe("Replaces the set.");

export const listCustomersInputSchema = paginationInputSchema.extend({
  email: noControlString(254, "email").optional().describe("Exact match."),
  domain: noControlString(253, "domain").optional().describe("Exact match."),
  external_source: customerSourceSchema.optional().describe("Give with external_id."),
  external_id: noControlString(255, "external_id").optional(),
  q: noControlString(200, "q").optional().describe("Searches name, company and identifiers."),
  tag: noControlString(200, "tag").optional().describe("Case-insensitive."),
});
export const createCustomerInputSchema = z.object({
  ...customerProfileInputShape,
  external_ids: customerExternalIdsInputSchema,
  idempotency_key: idempotencyKeySchema,
});
export const updateCustomerInputSchema = createCustomerInputSchema.extend({ id: idSchema });
export const upsertCustomerInputSchema = z.object({
  source: customerSourceSchema,
  external_id: noControlString(255, "external_id").min(1).describe("Unencoded."),
  ...customerProfileInputShape,
  url: z.string().max(2048).nullable().optional(),
  idempotency_key: idempotencyKeySchema,
});

// --- Audiences / subscribers -------------------------------------------------

const SUBSCRIBER_STATUSES = [
  "subscribed",
  "pending",
  "unsubscribed",
  "bounced",
  "complained",
  "suppressed",
  "transactional_only",
  "dormant",
] as const;
const SUBSCRIBER_OUTCOMES = [
  "created",
  "updated",
  "skipped_not_mailable",
  "skipped_invalid",
  "skipped_cap",
  "skipped_quota",
] as const;

const mergeFieldsSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.null()]),
);

const mergeFieldsInputSchema = z
  .record(
    noControlString(64, "merge field key"),
    z.union([noControlString(500, "merge field value"), z.number(), z.boolean(), z.null()]),
  )
  .refine((value) => Object.keys(value).length <= 50, {
    message: "At most 50 merge fields are allowed.",
  });

// An audience's own wording for one email, per language. The API applies the rules (subject 120
// characters on one line, message 600, no links, domains, email addresses, phone numbers or
// invisible characters) and answers 422 with one detail per field.
const emailCopyEntrySchema = z.object({
  subject: z.string().min(1).max(480),
  message: z.string().min(1).max(2400),
});

export const emailCopySchema = z
  .object({
    en: emailCopyEntrySchema.optional(),
    fr: emailCopyEntrySchema.optional(),
    es: emailCopyEntrySchema.optional(),
  })
  .strict();

const EMAIL_COPY_RULES =
  "Replaces the whole object, so include every language to keep. Per language: a one-line subject up to 120 characters and a message up to 600. A missing language gets the built-in email. No links, domains, email addresses, phone numbers or invisible characters.";

export const audienceSchema = z.object({
  object: z.literal("audience"),
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  member_count: z.number(),
  subscribed_count: z.number(),
  consent_source: z.string().nullable(),
  feed_enabled: z.boolean(),
  feed_url: z.string().nullable(),
  view_in_browser_default: z
    .boolean()
    .describe("Whether new issues for this audience start with a View in browser link."),
  track_engagement_default: z
    .boolean()
    .describe(
      "Whether a new newsletter for this audience tracks opens and clicks when its creator omits track_engagement.",
    ),
  publish_target_default: z
    .enum(NEWSLETTER_PUBLISH_TARGETS)
    .describe(
      "Where new issues created in the dashboard for this audience go. A target that needs the web is email only while the audience has neither its website nor its feed on.",
    ),
  add_utm_tags_default: z
    .boolean()
    .describe("Whether new issues created in the dashboard for this audience add UTM tags."),
  feed_entry_url_default: z
    .string()
    .nullable()
    .describe(
      "The feed title link new issues created in the dashboard for this audience start with, or null.",
    ),
  cleanup_enabled: z
    .boolean()
    .describe(
      "List cleanup: a cold subscriber gets one last-chance email instead of a newsletter, and becomes dormant without a keep click within 14 days.",
    ),
  cleanup_ignored_issues: z.number().int(),
  cleanup_inactive_days: z.number().int(),
  cleanup_send_last_chance: z
    .boolean()
    .describe(
      "Whether a cold subscriber gets the last-chance email first (true) or becomes dormant at the next send with no email (false).",
    ),
  confirmation_email_copy: emailCopySchema
    .nullable()
    .describe("The confirmation email's own wording, or null for the built-in wording."),
  last_chance_email_copy: emailCopySchema
    .nullable()
    .describe("The last-chance email's own wording, or null for the built-in wording."),
  created_at: z.string(),
  updated_at: z.string(),
});

export const audienceFeedSchema = z.object({
  object: z.literal("audience_feed"),
  audience_id: z.string(),
  enabled: z.boolean(),
  title: z.string().nullable(),
  subtitle: z.string().nullable(),
  site_url: z.string().nullable(),
  canonical_url: z.string().nullable(),
  author_name: z.string().nullable(),
  icon_url: z.string().nullable(),
  entry_limit: z.number().int().nullable(),
  url: z.string().nullable(),
  updated_at: z.string(),
});

export const notMailableReasonSchema = z.union([
  z.object({
    reason: z.literal("unsubscribed"),
    source: z.literal("newsletter_optout"),
    created_at: z.string(),
    newsletter_id: z.string().nullable(),
    test_send: z.boolean(),
  }),
  z.object({
    reason: serverEnum(SUPPRESSION_REASONS),
    source: z.literal("suppression"),
    created_at: z.string(),
    expires_at: z.string().nullable(),
  }),
  // A reason from a source this build does not know.
  z.object({ reason: z.string(), source: z.string(), created_at: z.string() }),
]);

export const subscriberSchema = z.object({
  object: z.literal("subscriber"),
  id: z.string(),
  audience_id: z.string(),
  email_address: z.string(),
  display_name: z.string().nullable(),
  status: z.enum(SUBSCRIBER_STATUSES).describe("The subscriber's status in this audience."),
  mailable: z
    .boolean()
    .describe(
      "Whether the organization may send newsletters to the address now, across all audiences.",
    ),
  not_mailable_reasons: z
    .array(notMailableReasonSchema)
    .describe(
      "Why the address cannot receive newsletters, most decisive first. Empty when mailable.",
    ),
  merge_fields: mergeFieldsSchema,
  consent_source: z.string().nullable(),
  signup_source: z
    .string()
    .nullable()
    .describe("The reader's signup source, such as checklist, or null."),
  created_at: z.string(),
  updated_at: z.string(),
});

export const subscriberResultSchema = z.object({
  email_address: z.string(),
  outcome: z.enum(SUBSCRIBER_OUTCOMES),
  reason: z
    .enum([...SUBSCRIBER_SKIP_REASONS, ...SUBSCRIBER_INVALID_REASONS])
    .optional()
    .describe(
      "Present when outcome is skipped_not_mailable or skipped_invalid. For skipped_not_mailable, not_resubscribable_status means the member is unsubscribed, bounced or complained in this audience, and only resubscribe changes that. For skipped_invalid: malformed, duplicate (earlier in the same request), role_address, test_address, disposable_domain, typo (see suggestion), spam_trap, no_mail_domain or undeliverable (Shipmail will not send to it).",
    ),
  suggestion: z
    .string()
    .nullable()
    .optional()
    .describe(
      "Present when outcome is skipped_invalid: the corrected address for a typo, else null.",
    ),
});

export const audienceOutputSchema = z.object({ audience: audienceSchema });
export const audienceFeedOutputSchema = z.object({ feed: audienceFeedSchema });
export const audiencesOutputSchema = z.object({
  data: z.array(audienceSchema),
  pagination: paginationSchema,
});
export const subscriberOutputSchema = z.object({ subscriber: subscriberSchema });
export const subscribersOutputSchema = z.object({
  data: z.array(subscriberSchema),
  pagination: paginationSchema,
});
export const subscriberResultOutputSchema = subscriberResultSchema;
export const subscribersBatchOutputSchema = z.object({
  dry_run: z.literal(true).optional().describe("Present and true only for a dry run."),
  results: z.array(subscriberResultSchema),
});
export const confirmationResendSchema = z.object({
  object: z.literal("confirmation_resend"),
  audience_id: z.string(),
  sent: z.number(),
  failed: z.number(),
  skipped: z.object({
    not_found: z.number(),
    not_pending: z.number(),
    too_old: z.number(),
    resend_limit: z.number(),
    recently_sent: z.number(),
  }),
  remaining: z.number(),
});
export const confirmationResendOutputSchema = z.object({ result: confirmationResendSchema });

export const listAudiencesInputSchema = paginationInputSchema;

export const createAudienceInputSchema = z.object({
  name: noControlString(200, "name").min(1),
  description: noControlString(2000, "description").nullish(),
  consent_source: noControlString(500, "consent_source")
    .min(1)
    .describe("Where and how these people opted in (consent attestation)."),
  idempotency_key: idempotencyKeySchema,
});

export const updateAudienceInputSchema = z.object({
  id: idSchema,
  name: noControlString(200, "name").min(1).optional(),
  description: noControlString(2000, "description").nullish(),
  view_in_browser_default: z
    .boolean()
    .optional()
    .describe("Default view_in_browser for new issues."),
  track_engagement_default: z
    .boolean()
    .optional()
    .describe("Default track_engagement for new newsletters. Off by default."),
  publish_target_default: z
    .enum(NEWSLETTER_PUBLISH_TARGETS)
    .optional()
    .describe("Default publish_target for new dashboard issues."),
  add_utm_tags_default: z
    .boolean()
    .optional()
    .describe("Default add_utm_tags for new dashboard issues."),
  feed_entry_url_default: newsletterWebUrlSchema
    .nullable()
    .optional()
    .describe("Default feed_entry_url for new dashboard issues. null clears it."),
  cleanup_enabled: z
    .boolean()
    .optional()
    .describe(
      "List cleanup: a cold subscriber gets a last-chance email instead of the next newsletter.",
    ),
  cleanup_ignored_issues: z
    .number()
    .int()
    .min(2)
    .max(100)
    .optional()
    .describe("Tracked newsletters ignored in a row before a subscriber is cold. Default 6."),
  cleanup_inactive_days: z
    .number()
    .int()
    .min(30)
    .max(3650)
    .optional()
    .describe("Days without a sign of life before a subscriber is cold. Default 180."),
  cleanup_send_last_chance: z
    .boolean()
    .optional()
    .describe(
      "true (default) sends the last-chance email first; false makes a cold subscriber dormant at the next send.",
    ),
  confirmation_email_copy: emailCopySchema
    .nullish()
    .describe(
      `Double opt-in confirmation email wording. null or {} clears it. ${EMAIL_COPY_RULES} Setting text needs a paid plan and newsletter sending in good standing.`,
    ),
  last_chance_email_copy: emailCopySchema
    .nullish()
    .describe("Last-chance email wording. Same rules as confirmation_email_copy."),
  idempotency_key: idempotencyKeySchema,
});

export const audienceFeedInputSchema = z.object({
  audience_id: idSchema,
});

// The API caps feed URLs at 2000 characters (updateAudienceFeedApiSchema); mirror it so
// the MCP never accepts a URL the API would reject with 422.
const feedPublicHttpsUrlSchema = publicHttpsUrlSchema.refine(
  (value) => value.length <= 2_000,
  "URL must be 2000 characters or fewer.",
);

export const updateAudienceFeedInputSchema = audienceFeedInputSchema
  .extend({
    enabled: z.boolean().optional(),
    title: noControlString(200, "title").nullish(),
    subtitle: noControlString(500, "subtitle").nullish(),
    site_url: feedPublicHttpsUrlSchema.nullish(),
    canonical_url: feedPublicHttpsUrlSchema
      .nullish()
      .describe("Publisher-owned https feed URL for the Atom self link. null clears it."),
    author_name: noControlString(200, "author_name").nullish(),
    icon_url: feedPublicHttpsUrlSchema.nullish(),
    entry_limit: z
      .number()
      .int()
      .min(10)
      .max(100)
      .nullish()
      .describe("Recent newsletters kept in the feed. null uses the default."),
    idempotency_key: idempotencyKeySchema,
  })
  .refine(
    (value) =>
      value.enabled !== undefined ||
      value.title !== undefined ||
      value.subtitle !== undefined ||
      value.site_url !== undefined ||
      value.canonical_url !== undefined ||
      value.author_name !== undefined ||
      value.icon_url !== undefined ||
      value.entry_limit !== undefined,
    { message: "Provide at least one feed setting to update." },
  );

export const audienceFeedMutationInputSchema = audienceFeedInputSchema.extend({
  idempotency_key: idempotencyKeySchema,
});

export const listSubscribersInputSchema = paginationInputSchema.extend({
  audience_id: idSchema,
  status: z.enum(SUBSCRIBER_STATUSES).optional(),
  email: emailSchema.optional().describe("Exact match."),
});

const signupSourceSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_-]{1,40}$/, "Use up to 40 lowercase letters, digits, - or _.");

const subscriberFieldsSchema = z.object({
  email_address: emailSchema,
  display_name: noControlString(200, "display_name").nullish(),
  merge_fields: mergeFieldsInputSchema.optional(),
  consent_source: noControlString(500, "consent_source").nullish(),
  consent_ip: noControlString(64, "consent_ip").nullish(),
  signup_source: signupSourceSchema
    .nullish()
    .describe("Starts live flows triggered by this source, even for an existing subscriber."),
});

export const addSubscriberInputSchema = subscriberFieldsSchema.extend({
  audience_id: idSchema,
  idempotency_key: idempotencyKeySchema,
});

export const addSubscribersBatchInputSchema = z.object({
  audience_id: idSchema,
  subscribers: z.array(subscriberFieldsSchema).min(1).max(1000),
  dry_run: z
    .boolean()
    .optional()
    .describe(
      "Returns each row's outcome without writing, charging or sending. Skips quota and permission checks.",
    ),
  idempotency_key: idempotencyKeySchema,
});

export const getSubscriberInputSchema = z.object({
  audience_id: idSchema,
  subscriber_id: idSchema,
});

export const getSubscriberByEmailInputSchema = z.object({
  audience_id: idSchema,
  email: emailSchema,
});

export const updateSubscriberInputSchema = z.object({
  audience_id: idSchema,
  subscriber_id: idSchema,
  display_name: noControlString(200, "display_name").nullish(),
  merge_fields: mergeFieldsInputSchema.optional(),
  idempotency_key: idempotencyKeySchema,
});

export const subscriberActionInputSchema = z.object({
  audience_id: idSchema,
  subscriber_id: idSchema,
  idempotency_key: idempotencyKeySchema,
});

export const unsubscribeSubscriberInputSchema = subscriberActionInputSchema.extend({
  scope: z
    .enum(["organization", "audience"])
    .optional()
    .describe(
      "organization (default): no newsletter of the organization reaches the address again. audience: leaves this audience only.",
    ),
});

export const resubscribeSubscriberInputSchema = subscriberActionInputSchema.extend({
  consent_source: noControlString(500, "consent_source")
    .min(1)
    .describe("How the subscriber opted in again."),
});

export const resendSubscriberConfirmationInputSchema = z.object({
  audience_id: idSchema,
  subscriber_ids: z
    .array(idSchema)
    .min(1)
    .max(100)
    .optional()
    .describe("Omit to email every eligible pending subscriber, at most 500 per call."),
  idempotency_key: idempotencyKeySchema,
});

// Mirrors newsletterSegmentDefinitionSchema in the app's newsletter audience tools.
const segmentMergeFieldKeySchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9_]{1,80}$/, "field must be 1-80 lowercase letters, digits or underscores.");

const segmentRuleSchema = z.union([
  z.discriminatedUnion("operator", [
    z.object({
      kind: z.literal("merge_field"),
      field: segmentMergeFieldKeySchema,
      operator: z.enum(["equals", "not_equals", "contains", "not_contains"]),
      value: z.string().trim().max(500).describe("Case-insensitive."),
    }),
    z.object({
      kind: z.literal("merge_field"),
      field: segmentMergeFieldKeySchema,
      operator: z.enum(["is_set", "is_not_set"]),
      value: z.literal("").optional().describe("Omit."),
    }),
  ]),
  z.object({
    kind: z.literal("join_date"),
    operator: z.enum(["before", "after", "on_or_before", "on_or_after"]),
    value: z.iso.date().describe("YYYY-MM-DD, compared in UTC."),
  }),
  z.object({
    kind: z.literal("engagement_tier"),
    operator: z.enum(["is", "is_not"]),
    value: z.enum(["engaged", "cooling", "cold", "dormant", "not_enough_data"]),
  }),
  z.object({
    kind: z.literal("last_sign_of_life"),
    operator: z.enum(["within_days", "not_within_days"]),
    value: z.number().int().min(1).max(3650).describe("Days."),
  }),
  z.object({
    kind: z.literal("issues_received"),
    operator: z.enum(["at_least", "at_most"]),
    value: z.number().int().min(0).max(100_000),
  }),
]);

export const segmentDefinitionSchema = z.object({
  match: z.enum(["all", "any"]),
  rules: z.array(segmentRuleSchema).min(1).max(10),
});

export const segmentSchema = z.object({
  object: z.literal("segment"),
  id: z.string(),
  audience_id: z.string(),
  name: z.string(),
  definition: segmentDefinitionSchema,
  matching_count: z.number().int().describe("Subscribed members the definition matches now."),
  created_at: z.string(),
  updated_at: z.string(),
});

export const segmentOutputSchema = z.object({ segment: segmentSchema });
export const segmentsOutputSchema = z.object({ data: z.array(segmentSchema) });

const segmentIdInputSchema = z
  .string()
  .trim()
  .max(80)
  .regex(/^nwsseg_[A-Za-z0-9_-]+$/, "Segment ID must start with nwsseg_.");

const segmentNameInputSchema = noControlString(120, "name")
  .trim()
  .min(1)
  .describe("Unique within the audience.");

export const listSegmentsInputSchema = z.object({
  audience_id: idSchema,
});

export const getSegmentInputSchema = listSegmentsInputSchema.extend({
  segment_id: segmentIdInputSchema,
});

export const createSegmentInputSchema = listSegmentsInputSchema.extend({
  name: segmentNameInputSchema,
  definition: segmentDefinitionSchema,
  idempotency_key: idempotencyKeySchema,
});

export const updateSegmentInputSchema = getSegmentInputSchema
  .extend({
    name: segmentNameInputSchema.optional(),
    definition: segmentDefinitionSchema.optional().meta({
      description: "The whole definition, as in shipmail_create_audience_segment.",
      [PUBLISH_SUMMARY]: true,
    }),
    idempotency_key: idempotencyKeySchema,
  })
  .refine((value) => value.name !== undefined || value.definition !== undefined, {
    message: "Provide name, definition, or both.",
  });

export const deleteSegmentInputSchema = getSegmentInputSchema.extend({
  idempotency_key: idempotencyKeySchema,
});

// --- Newsletters -------------------------------------------------------------

export const newsletterDomainSchema = z.object({
  object: z.literal("newsletter_domain"),
  id: z.string(),
  root_domain_name: z.string(),
  domain_name: z.string(),
  from_local_part: z.string(),
  from_address: z.string(),
  mail_from_domain: z.string().nullable(),
  reply_to_address: z.string().nullable(),
  status: z.enum(NEWSLETTER_DOMAIN_STATUSES),
  dkim_status: z.enum(NEWSLETTER_DOMAIN_RECORD_STATUSES),
  mail_from_status: z.enum(NEWSLETTER_DOMAIN_RECORD_STATUSES),
  spf_status: z.enum(NEWSLETTER_DOMAIN_RECORD_STATUSES),
  dmarc_status: z.enum(NEWSLETTER_DOMAIN_RECORD_STATUSES),
  verified_at: z.string().nullable(),
  dns_records: z
    .array(
      z.object({
        key: z.enum(["dkim", "mail_from_mx", "mail_from_spf", "dmarc"]),
        type: z.enum(["CNAME", "MX", "TXT"]),
        host: z.string(),
        value: z.string(),
        priority: z.number().nullable(),
        ttl: z.number().nullable(),
        description: z.string(),
      }),
    )
    .describe("The records to publish at the DNS host before verifying."),
  created_at: z.string(),
  updated_at: z.string(),
});

export const newsletterSenderIdentitySchema = z.object({
  object: z.literal("newsletter_sender_identity"),
  id: z.string(),
  newsletter_domain_id: z.string(),
  from_name: z.string(),
  from_address: z.string(),
  business_name: z.string(),
  postal_address: z.string().nullable(),
  footer_text: z.string().nullable(),
  domain_status: z.enum(NEWSLETTER_DOMAIN_STATUSES),
  is_default: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const newsletterSchema = z.object({
  object: z.literal("newsletter"),
  id: z.string(),
  audience_id: z.string().nullable(),
  sender_identity_id: z.string().nullable(),
  newsletter_domain_id: z.string().nullable(),
  name: z.string(),
  subject: z.string().nullable(),
  preview_text: z.string().nullable(),
  from_name: z.string().nullable(),
  from_address: z.string(),
  reply_to_address: z.string().nullable(),
  blocks: z.array(z.lazy(() => newsletterBlockOutputSchema)).nullable(),
  body_html: z.string().nullable(),
  body_text: z.string().nullable(),
  status: z.enum(NEWSLETTER_STATUSES),
  archive_visibility: z
    .enum(NEWSLETTER_ARCHIVE_VISIBILITIES)
    .describe(NEWSLETTER_ARCHIVE_VISIBILITY_DESCRIPTION),
  publish_target: z
    .enum(NEWSLETTER_PUBLISH_TARGETS)
    .describe(NEWSLETTER_PUBLISH_TARGET_DESCRIPTION),
  view_in_browser: z
    .boolean()
    .describe("Whether the email carries a View in browser link to the issue's own page."),
  feed_entry_url: newsletterWebUrlSchema.nullable(),
  styling_mode: z
    .enum(NEWSLETTER_STYLING_MODES)
    .describe(
      "styled applies Shipmail's email theme. plain sends your HTML without injected styles, width, or centering, so the reader's email client styles it.",
    ),
  topics: z
    .array(z.string())
    .default([])
    .describe(
      "The issue's topics, each listed as an Atom category in the audience's feed and as a topic on its newsletter website.",
    ),
  author_id: z.string().nullable().default(null),
  removed_html: z
    .array(z.string())
    .optional()
    .describe("What Shipmail takes out of the custom HTML before it sends."),
  track_engagement: z.boolean().describe("Whether this newsletter tracks opens and clicks."),
  add_utm_tags: z.boolean().describe("Whether this newsletter adds UTM tags to its links."),
  opened_count: z
    .number()
    .int()
    .nullable()
    .describe(
      "Unique recipients with at least one counted open, excluding Apple Mail Privacy Protection preloads. Null when track_engagement is false.",
    ),
  clicked_count: z
    .number()
    .int()
    .nullable()
    .describe(
      "Unique recipients who clicked at least one tracked link, excluding link scanners. Null when track_engagement is false.",
    ),
  feed_click_count: z
    .number()
    .int()
    .nullable()
    .describe(
      "Clicks on the newsletter's Atom feed entry, title link included. Every click counts, not unique readers; feed readers and link scanners are excluded. Null when track_engagement is false.",
    ),
  send_limit: z
    .number()
    .int()
    .nullable()
    .describe("The limit the newsletter was scheduled with. Null sends to everyone."),
  held_count: z
    .number()
    .int()
    .describe("Subscribers held past send_limit, waiting to be sent to more."),
  subject_b: z.string().nullable(),
  subject_test_percent: z.number().int().nullable(),
  subject_test_hours: z.number().int().nullable(),
  subject_test_winner: z
    .enum(["a", "b"])
    .nullable()
    .describe("a is subject, b is subject_b. Null until the test decides; a tie keeps a."),
  subject_test_decided_at: z.string().nullable(),
  preflight_status: z.enum(NEWSLETTER_PREFLIGHT_STATUSES),
  preflight_results: z.record(z.string(), z.unknown()),
  send_window_hours: z.number().int(),
  send_rate_per_hour: z.number().int(),
  recipient_count: z.number().int(),
  sent_count: z.number().int(),
  delivered_count: z.number().int(),
  bounced_count: z.number().int(),
  complained_count: z.number().int(),
  failed_count: z.number().int(),
  skipped_count: z.number().int(),
  last_test_sent_at: z.string().nullable(),
  last_test_recipient: z.string().nullable(),
  content_changed_since_test_send: z.boolean(),
  scheduled_at: z.string().nullable(),
  approved_at: z.string().nullable(),
  started_at: z.string().nullable(),
  published_at: z.string().nullable(),
  archive_url: z.string().nullable(),
  completed_at: z.string().nullable(),
  cancelled_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const newsletterPreflightItemSchema = z.object({
  key: z.string(),
  label: z.string(),
  status: z.enum(NEWSLETTER_PREFLIGHT_ITEM_STATUSES),
  message: z.string(),
});

export const newsletterUrlBreakdownSchema = z.object({
  href_count: z.number().int(),
  image_src_count: z.number().int(),
  video_href_count: z.number().int(),
  text_url_count: z.number().int(),
  unique_url_count: z.number().int(),
  max_unique_urls: z.number().int(),
  urls: z.array(
    z.object({
      url: z.string(),
      source: z.enum(["href", "image_src", "video_href", "text"]),
    }),
  ),
  offending_urls: z.array(z.string()),
});

export const newsletterPreflightSchema = z.object({
  object: z.literal("newsletter_preflight"),
  newsletter_id: z.string(),
  status: z.enum(NEWSLETTER_PREFLIGHT_STATUSES),
  items: z.array(newsletterPreflightItemSchema),
  url_breakdown: newsletterUrlBreakdownSchema,
});

export const newsletterPreviewSchema = z.object({
  object: z.literal("newsletter_preview"),
  newsletter_id: z.string(),
  subject: z.string().describe("The subject with merge tags rendered for the reader."),
  html: z.string().describe("The full email as delivered, footer and unsubscribe link included."),
  archive_html: z.string(),
  text: z.string(),
  headers: z
    .record(z.string(), z.string())
    .describe("Header name to value, such as List-Unsubscribe and Reply-To."),
  warnings: z.array(
    z.object({
      kind: z.string(),
      severity: z.enum(["fail", "warn"]),
      message: z.string(),
      removed: z.array(z.string()).optional(),
    }),
  ),
  url_breakdown: newsletterUrlBreakdownSchema,
});

export const newsletterTestSendSchema = z.object({
  object: z.literal("newsletter_test_send"),
  id: z.string(),
  newsletter_id: z.string(),
  message_id: z.string().nullable(),
  recipient_email: z.string(),
  status: z.enum(NEWSLETTER_TEST_SEND_STATUSES),
  last_error: z.string().nullable(),
  sent_at: z.string().nullable(),
  created_at: z.string(),
});

export const newsletterAssetSchema = z.object({
  object: z.literal("newsletter_asset"),
  id: z.string(),
  kind: z.enum(["image", "video"]),
  filename: z.string(),
  content_type: z.string(),
  byte_size: z.number().int(),
  checksum_sha256: z.string(),
  url: z.string(),
  image_url: z.string().nullable(),
  video_url: z.string().nullable(),
  thumbnail_url: z.string().nullable(),
  thumbnail_content_type: z.string().nullable(),
  thumbnail_byte_size: z.number().int().nullable(),
  duration_seconds: z.number().nullable(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  created_at: z.string(),
});

export const newsletterAssetStorageUsageSchema = z.object({
  used_bytes: z.number().int(),
  limit_bytes: z.number().int().nullable(),
  remaining_bytes: z.number().int().nullable(),
  over_limit: z.boolean(),
  plan: z.string(),
  is_in_trial: z.boolean(),
  next_upgrade: z
    .object({
      plan: z.string(),
      storage_bytes: z.number().int(),
    })
    .nullable(),
});

export const newsletterOutputSchema = z.object({ newsletter: newsletterSchema });
export const newsletterAssetOutputSchema = z.object({ asset: newsletterAssetSchema });
export const newsletterAssetsOutputSchema = z.object({
  data: z.array(newsletterAssetSchema),
  pagination: paginationSchema,
  storage: newsletterAssetStorageUsageSchema,
});
export const newsletterDomainsOutputSchema = z.object({
  data: z.array(newsletterDomainSchema),
  pagination: paginationSchema,
});
export const newsletterSenderIdentitiesOutputSchema = z.object({
  data: z.array(newsletterSenderIdentitySchema),
  pagination: paginationSchema,
});
export const newsletterDomainOutputSchema = z.object({ newsletter_domain: newsletterDomainSchema });
export const newsletterSenderIdentityOutputSchema = z.object({
  newsletter_sender_identity: newsletterSenderIdentitySchema,
});

export const createNewsletterDomainInputSchema = z.object({
  root_domain: domainNameSchema.describe("A domain you own, such as example.com."),
  subdomain: noControlString(253, "subdomain")
    .min(1)
    .nullable()
    .optional()
    .describe(
      'A label under root_domain (default "news"), the full subdomain, or null for the main domain.',
    ),
  from_local_part: noControlString(64, "from_local_part")
    .optional()
    .describe('The part before @ in From. Default "updates".'),
  reply_to_address: emailSchema.describe("Where replies go; a domain you receive mail on."),
  reply_to_name: noControlString(160, "reply_to_name").optional(),
  idempotency_key: idempotencyKeySchema,
});
export const newsletterDomainByIdInputSchema = z.object({
  id: idSchema,
  idempotency_key: idempotencyKeySchema,
});
const MAKE_DEFAULT_DESCRIPTION =
  "true makes it the default. false removes it as the default if it is. Omit to leave the default alone; a first identity becomes the default.";
export const getNewsletterDomainInputSchema = z.object({
  id: idSchema,
});
export const getNewsletterSenderIdentityInputSchema = z.object({
  id: idSchema,
});
export const createNewsletterSenderIdentityInputSchema = z.object({
  newsletter_domain_id: idSchema,
  from_name: noControlString(120, "from_name").min(1),
  business_name: noControlString(160, "business_name")
    .min(1)
    .describe("Legal or trading name, shown in the footer."),
  postal_address: noControlString(500, "postal_address").nullish(),
  footer_text: noControlString(500, "footer_text").nullish(),
  make_default: z.boolean().optional().describe(MAKE_DEFAULT_DESCRIPTION),
  idempotency_key: idempotencyKeySchema,
});
export const updateNewsletterSenderIdentityInputSchema = z.object({
  id: idSchema,
  newsletter_domain_id: idSchema.optional(),
  from_name: noControlString(120, "from_name").min(1).optional(),
  business_name: noControlString(160, "business_name").min(1).optional(),
  postal_address: noControlString(500, "postal_address").nullish(),
  footer_text: noControlString(500, "footer_text").nullish(),
  make_default: z.boolean().optional().describe(MAKE_DEFAULT_DESCRIPTION),
  idempotency_key: idempotencyKeySchema,
});
export const newsletterSenderIdentityByIdInputSchema = z.object({
  id: idSchema,
  idempotency_key: idempotencyKeySchema,
});
export const newslettersOutputSchema = z.object({
  data: z.array(newsletterSchema),
  pagination: paginationSchema,
});
export const newsletterPreflightOutputSchema = z.object({
  preflight: newsletterPreflightSchema,
});
export const newsletterPreviewOutputSchema = z.object({
  preview: newsletterPreviewSchema,
});

export const newsletterRecipientSchema = z.object({
  object: z.literal("newsletter_recipient"),
  id: z.string(),
  newsletter_id: z.string(),
  email_address: z.string(),
  status: serverEnum(NEWSLETTER_RECIPIENT_STATUSES),
  reason: serverEnum(NEWSLETTER_RECIPIENT_REASONS)
    .nullable()
    .describe("Why the reader was skipped or the send ended as it did; null otherwise."),
  subscriber_id: z.string().nullable(),
  sent_at: z.string().nullable(),
  delivered_at: z.string().nullable(),
  bounced_at: z.string().nullable(),
  complained_at: z.string().nullable(),
  unsubscribed_at: z.string().nullable(),
  created_at: z.string(),
});
export const newsletterRecipientOutputSchema = z.object({
  recipient: newsletterRecipientSchema,
});
export const newsletterRecipientsOutputSchema = z.object({
  data: z.array(newsletterRecipientSchema),
  pagination: paginationSchema,
});
export const listNewsletterRecipientsInputSchema = paginationInputSchema.extend({
  id: idSchema,
  status: z.enum(NEWSLETTER_RECIPIENT_STATUSES).optional(),
  reason: z
    .enum(NEWSLETTER_RECIPIENT_REASONS)
    .optional()
    .describe("Such as opted_out or suppressed."),
});
export const getNewsletterRecipientByEmailInputSchema = z.object({
  id: idSchema,
  email: emailSchema,
});
export const newsletterTestSendOutputSchema = z.object({
  test_send: newsletterTestSendSchema,
});

const newsletterCalloutVariantSchema = z.enum(["accent", "info", "warning", "success", "surface"]);
const newsletterColumnRatioSchema = z.enum(["50-50", "33-67", "67-33"]);
const newsletterButtonAlignSchema = z.enum(["left", "center", "right"]);
const newsletterColumnImageFitSchema = z.enum(["natural", "contain", "cover"]);
const NEWSLETTER_INLINE_HTML_HINT =
  "Allowed tags are a, b, br, code, em, i, p, s, span, strong, and u.";
// eslint-disable-next-line no-control-regex
const NO_CONTROL_CHARS_EXCEPT_LINE_BREAKS = /^[^\x00-\x08\x0B\x0C\x0E-\x1F\x7F]*$/;

type NewsletterBlockFields = {
  readonly text: (max: number, fieldName: string) => z.ZodString;
  readonly trimmedText: (max: number) => z.ZodString;
  readonly pollText: (max: number) => z.ZodString;
  readonly multiline: (max: number, fieldName: string) => z.ZodString;
  readonly linkUrl: z.ZodType<string>;
  readonly imageUrl: z.ZodType<string>;
  readonly webUrl: z.ZodType<string>;
  readonly httpsUrl: z.ZodType<string>;
  readonly videoUrl: z.ZodType<string>;
};

// Arguments refuse control characters, except the line breaks a code block needs. A response
// carries whatever the API stored, so its schema checks only the shape: a stricter one would turn
// a successful write into an output-schema error.
const newsletterBlockArgumentFields: NewsletterBlockFields = {
  text: noControlString,
  trimmedText: (max) => z.string().trim().max(max).regex(NO_CONTROL_CHARS),
  pollText: (max) =>
    z
      .string()
      .trim()
      .min(1)
      .max(max)
      .regex(NO_CONTROL_CHARS)
      .refine((value) => !value.includes("{{"), "Remove merge tags from poll text."),
  multiline: (max, fieldName) =>
    z
      .string()
      .max(max)
      .refine((value) => NO_CONTROL_CHARS_EXCEPT_LINE_BREAKS.test(value), {
        message: `${fieldName} must not contain control characters other than line breaks and tabs.`,
      }),
  linkUrl: newsletterLinkUrlSchema,
  imageUrl: publicHttpsUrlSchema,
  webUrl: z.url({ protocol: /^https?$/ }).max(2048),
  httpsUrl: z
    .url({ protocol: /^https$/ })
    .max(2048)
    .refine((value) => {
      try {
        const url = new URL(value);
        return (
          /^https:\/\//i.test(value) && !url.username && !url.password && !/[{}]/.test(url.hostname)
        );
      } catch {
        return false;
      }
    }, "Use an absolute HTTPS URL without credentials.")
    .describe("Absolute HTTPS URL without credentials."),
  videoUrl: newsletterVideoUrlSchema,
};
const newsletterBlockResponseFields: NewsletterBlockFields = {
  text: (max) => z.string().max(max),
  trimmedText: (max) => z.string().max(max),
  pollText: (max) => z.string().min(1).max(max),
  multiline: (max) => z.string().max(max),
  linkUrl: z.string(),
  imageUrl: z.string(),
  webUrl: z.string(),
  httpsUrl: z.string(),
  videoUrl: z.string(),
};

// Described once on each blocks field rather than on every block type, which would repeat it in
// the tool schema for each block type.
const NEWSLETTER_BLOCKS_DESCRIPTION =
  "Per-block visibility: channel all, email or web; segment_id with segment_rule in or not_in. Segment membership is fixed at scheduling. The website shows a block as a reader in no segment sees it. Welcome emails take channel only. background surface, accent, highlight or contrast puts a band of color behind a block; neighbors with the same one share it.";
const NEWSLETTER_BLOCKS_SUMMARY = {
  description: "Blocks as in shipmail_create_newsletter. Welcome emails take channel only.",
  [PUBLISH_SUMMARY]: true,
};
const NEWSLETTER_DESIGN_SUMMARY = "A whole design, as in shipmail_update_audience_design.";

function newsletterBlockSchema({
  text,
  trimmedText,
  pollText,
  multiline,
  linkUrl,
  imageUrl,
  webUrl,
  httpsUrl,
  videoUrl,
}: NewsletterBlockFields): z.ZodType<NewsletterBlock> {
  const blockText = text(10_000, "newsletter block text").min(1);
  const richProse = blockText.describe(
    `Bare text or sanitized inline HTML. ${NEWSLETTER_INLINE_HTML_HINT}`,
  );
  const columnBody = text(10_000, "newsletter column body").describe(
    `Optional bare text or sanitized inline HTML. ${NEWSLETTER_INLINE_HTML_HINT}`,
  );
  const optionalText = text(10_000, "newsletter block text").nullish();

  const columnContent = z
    .object({
      title: optionalText,
      body: columnBody.optional(),
      image_url: imageUrl.nullish(),
      image_alt: optionalText,
      image_fit: newsletterColumnImageFitSchema.optional(),
      cta_label: optionalText,
      cta_url: linkUrl.nullish(),
    })
    .superRefine((column, context) => {
      const hasCtaLabel = !!column.cta_label?.trim();
      const hasCtaUrl = !!column.cta_url;
      const hasCta = hasCtaLabel && hasCtaUrl;

      if (hasCtaLabel !== hasCtaUrl) {
        context.addIssue({
          code: "custom",
          message: "CTA label and URL must be provided together.",
        });
      }

      if (!column.title?.trim() && !column.body?.trim() && !column.image_url && !hasCta) {
        context.addIssue({
          code: "custom",
          message: "Add a heading, text, image, or CTA to this column.",
        });
      }
    });

  const visibility = z
    .object({
      channel: z.enum(["all", "email", "web"]).optional(),
      segment_id: text(64, "newsletter block segment_id").min(1).nullish(),
      segment_rule: z.enum(["in", "not_in"]).optional(),
    })
    .optional();

  const background = z.enum(["surface", "accent", "highlight", "contrast"]).optional();
  const eyebrow = text(80, "newsletter block eyebrow").nullish();
  const sideOrCenter = z.enum(["left", "center"]).optional();

  return z.discriminatedUnion("type", [
    z
      .object({
        type: z.literal("heading"),
        cover: z.enum(["agentic", "saas", "playful", "developer"]).optional(),
        cover_image_url: imageUrl.optional(),
        visibility,
        background,
        text: blockText,
        level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
        size: z.enum(["small", "medium", "large", "xlarge"]).optional(),
        align: newsletterButtonAlignSchema.optional(),
        eyebrow,
      })
      .refine((heading) => !heading.cover_image_url || !!heading.cover, {
        path: ["cover_image_url"],
        message: "Choose a cover style for the cover image, or use a hero block.",
      })
      .refine((heading) => !heading.cover || !(heading.size || heading.align || heading.eyebrow), {
        path: ["cover"],
        message: "A cover sets its own size and alignment and has no eyebrow. Remove them.",
      }),
    z.object({
      type: z.literal("paragraph"),
      visibility,
      background,
      body: richProse,
      size: z.enum(["small", "large"]).optional(),
      align: newsletterButtonAlignSchema.optional(),
    }),
    z
      .object({
        type: z.literal("hero"),
        visibility,
        background,
        eyebrow,
        title: blockText.max(200),
        body: optionalText,
        image_url: imageUrl.nullish(),
        alt: text(300, "hero alt text").nullish(),
        image_position: z.enum(["right", "below"]).optional(),
        align: sideOrCenter,
        button_label: text(120, "hero button label").nullish(),
        button_url: linkUrl.nullish(),
      })
      .refine((hero) => !!hero.button_label === !!hero.button_url, {
        path: ["button_url"],
        message: "Give the button both a label and an address.",
      }),
    z.object({
      type: z.literal("stats"),
      visibility,
      background,
      items: z
        .array(z.object({ value: blockText.max(12), label: blockText.max(80) }))
        .min(2)
        .max(4),
      align: sideOrCenter,
    }),
    z.object({
      type: z.literal("list"),
      visibility,
      background,
      ordered: z.boolean().optional(),
      items: z.array(richProse).min(1).max(50),
    }),
    z.object({
      type: z.literal("callout"),
      visibility,
      background,
      title: optionalText,
      body: richProse,
      variant: newsletterCalloutVariantSchema.optional(),
    }),
    z.object({
      type: z.literal("button"),
      color_role: z.enum(["accent", "text", "highlight"]).optional(),
      visibility,
      background,
      label: blockText.max(120),
      url: linkUrl,
      align: newsletterButtonAlignSchema.optional(),
    }),
    z.object({
      type: z.literal("image"),
      visibility,
      background,
      url: imageUrl,
      alt: blockText.max(300),
      align: newsletterButtonAlignSchema.optional(),
      link_url: linkUrl.nullish(),
      caption: optionalText,
      caption_url: linkUrl.nullish(),
      width_percent: z.number().int().min(10).max(100).optional(),
      crop: z
        .object({
          original_url: imageUrl,
          x: z.number().min(0).lt(1),
          y: z.number().min(0).lt(1),
          width: z.number().positive().max(1),
          height: z.number().positive().max(1),
        })
        .refine(
          ({ x, y, width, height }) => x + width <= 1 && y + height <= 1,
          "Keep the crop inside the image.",
        )
        .optional(),
    }),
    z.object({
      type: z.literal("video"),
      visibility,
      background,
      video_url: videoUrl,
      thumbnail_url: imageUrl,
      label: blockText.max(160),
    }),
    z.object({
      type: z.literal("columns"),
      visibility,
      background,
      ratio: newsletterColumnRatioSchema.optional(),
      left: columnContent,
      right: columnContent,
    }),
    z.object({
      type: z.literal("link_card"),
      visibility,
      background,
      url: webUrl,
      title: text(160, "link card title").nullish(),
      description: text(360, "link card description").nullish(),
      image_url: imageUrl.nullish(),
      alt: text(300, "link card alt text").nullish(),
      layout: z.enum(["large", "compact", "text"]).optional().describe("Defaults to large."),
    }),
    z
      .object({
        type: z.literal("product"),
        visibility,
        background,
        image_url: imageUrl,
        alt: trimmedText(300).min(1),
        name: trimmedText(100).min(1),
        label: trimmedText(60).min(1),
        url: httpsUrl,
        description: trimmedText(300).nullish(),
        price: trimmedText(40).nullish(),
        original_price: trimmedText(40).nullish().describe("Requires price."),
        image_position: z.enum(["left", "above"]).optional().describe("Defaults to left."),
      })
      .refine((product) => !product.original_price || !!product.price, {
        path: ["price"],
        message: "Include price when you supply original_price.",
      }),
    z.object({
      type: z.literal("gallery"),
      visibility,
      background,
      images: z
        .array(
          z.object({
            image_url: imageUrl,
            alt: trimmedText(300).min(1),
            caption: trimmedText(120).nullish(),
            url: httpsUrl.nullish(),
          }),
        )
        .min(2)
        .max(6),
      columns: z
        .union([z.literal(2), z.literal(3)])
        .optional()
        .describe("Defaults to 3."),
      mobile_columns: z
        .union([z.literal(1), z.literal(2)])
        .optional()
        .describe("Defaults to 1."),
    }),
    z
      .object({
        type: z.literal("table"),
        visibility,
        background,
        headers: z.array(trimmedText(80).min(1)).min(2).max(4),
        rows: z
          .array(z.array(trimmedText(300)).min(2).max(4))
          .min(1)
          .max(12)
          .describe("One plain text cell per header. Each row needs a nonblank cell."),
        caption: trimmedText(120).nullish(),
        align: z
          .array(newsletterButtonAlignSchema)
          .min(2)
          .max(4)
          .optional()
          .describe("One alignment per header. Defaults to left for every column."),
        row_headers: z
          .boolean()
          .optional()
          .describe("Defaults to true. Requires a nonblank first cell in every row."),
        mobile: z.enum(["stack", "grid"]).optional().describe("Defaults to stack."),
      })
      .superRefine(({ headers, rows, align, row_headers }, ctx) => {
        if (align && align.length !== headers.length) {
          ctx.addIssue({
            code: "custom",
            path: ["align"],
            message: "Use one alignment per header.",
          });
        }
        rows.forEach((row, i) => {
          if (row.length !== headers.length) {
            ctx.addIssue({
              code: "custom",
              path: ["rows", i],
              message: "Use one cell per header.",
            });
          }
          if (row_headers !== false && !row[0]?.trim()) {
            ctx.addIssue({ code: "custom", path: ["rows", i, 0], message: "Enter a row header." });
          } else if (!row.some((cell) => cell.trim())) {
            ctx.addIssue({
              code: "custom",
              path: ["rows", i],
              message: "Enter at least one nonblank cell.",
            });
          }
        });
      }),
    z.object({
      type: z.literal("table_of_contents"),
      visibility,
      background,
      title: trimmedText(80).nullish().describe("Omit or leave blank for no title."),
      depth: z
        .union([z.literal(2), z.literal(3)])
        .optional()
        .describe(
          "List visible headings in document order from H1 through this level. Defaults to 2.",
        ),
      numbered: z.boolean().optional().describe("Defaults to true."),
      linked: z.boolean().optional().describe("Defaults to true."),
    }),
    z.object({
      type: z.literal("link_list"),
      visibility,
      background,
      title: optionalText,
      items: z
        .array(
          z.object({
            label: blockText.max(180),
            url: linkUrl,
            description: optionalText,
          }),
        )
        .min(1)
        .max(20),
    }),
    z.object({
      type: z.literal("quote"),
      visibility,
      background,
      body: richProse,
      cite: optionalText,
      variant: z.enum(["bar", "large"]).optional(),
    }),
    z.object({
      type: z.literal("divider"),
      visibility,
      background,
    }),
    z.object({
      type: z.literal("spacer"),
      visibility,
      background,
      height: z.number().int().min(8).max(80).optional(),
    }),
    z.object({
      type: z.literal("code"),
      visibility,
      background,
      code: multiline(10_000, "newsletter code block").min(1),
    }),
    z.object({
      type: z.literal("event"),
      visibility,
      background,
      event_id: z
        .string()
        .regex(/^nwsevt_[0-9a-z]{24}$/, "Event ID must be nwsevt_ followed by 24 characters.")
        .describe(
          "A newsletter event (nwsevt_...), created in the dashboard. Shows its card with Going and Not going buttons; an event outside the issue's organization and audience renders nothing.",
        ),
    }),
    z.object({
      type: z.literal("poll"),
      visibility,
      background,
      question: pollText(160).describe(
        "Each email recipient can confirm one answer and change it later. Previews, test sends, web pages and feeds show read-only options.",
      ),
      answers: z
        .array(pollText(80))
        .min(2)
        .max(6)
        .refine(
          (answers) =>
            new Set(answers.map((answer) => answer.toLowerCase())).size === answers.length,
          "Poll answers must be distinct after trimming and ignoring case.",
        )
        .describe("Distinct answers after trimming and ignoring case."),
      allow_comments: z.boolean().optional().describe("Defaults to true."),
      show_results: z.boolean().optional().describe("Defaults to true."),
    }),
    z.object({
      type: z.literal("custom_html"),
      visibility,
      background,
      html: z.string().trim().min(1).max(250_000),
    }),
  ]);
}

const newsletterBlockInputSchema = newsletterBlockSchema(newsletterBlockArgumentFields);
const newsletterBlockOutputSchema = newsletterBlockSchema(newsletterBlockResponseFields);

// content_markdown replaces the whole body, so it comes alone. blocks with body_html stays
// accepted: blocks win.
const NEWSLETTER_ONE_BODY_SOURCE_MESSAGE = "Send content_markdown without blocks or body_html.";
function hasOneNewsletterBodySource(value: {
  readonly blocks?: readonly unknown[] | undefined;
  readonly body_html?: string | null | undefined;
  readonly content_markdown?: string | undefined;
}): boolean {
  if (value.content_markdown === undefined) return true;
  return (
    value.blocks === undefined &&
    !(typeof value.body_html === "string" && value.body_html.trim().length > 0)
  );
}

const newsletterDraftFieldsInputSchema = {
  audience_id: idSchema,
  sender_identity_id: idSchema.describe("From shipmail_list_newsletter_sender_identities."),
  name: noControlString(160, "name").min(1),
  subject: noControlString(200, "subject").min(1),
  preview_text: noControlString(240, "preview_text").nullish(),
  body_html: z.string().max(250_000).nullish(),
  body_text: z.string().max(250_000).nullish(),
  blocks: z
    .array(newsletterBlockInputSchema)
    .min(1)
    .max(200)
    .optional()
    .describe(NEWSLETTER_BLOCKS_DESCRIPTION),
  content_markdown: z
    .string()
    .max(100_000)
    .optional()
    .describe(
      "Markdown that replaces blocks and body_html: send it without them. Callout: a ':::callout' line (optionally info, warning or success, then a title), the text, a ':::' line. Raw HTML stays text.",
    ),
  send_window_hours: z
    .number()
    .int()
    .min(1)
    .max(24)
    .optional()
    .describe(NEWSLETTER_SEND_WINDOW_DESCRIPTION),
  archive_visibility: z
    .enum(NEWSLETTER_ARCHIVE_VISIBILITIES)
    .optional()
    .describe(NEWSLETTER_ARCHIVE_VISIBILITY_DESCRIPTION),
  publish_target: z
    .enum(NEWSLETTER_PUBLISH_TARGETS)
    .optional()
    .describe(NEWSLETTER_PUBLISH_TARGET_DESCRIPTION),
  view_in_browser: z.boolean().optional().describe(NEWSLETTER_VIEW_IN_BROWSER_DESCRIPTION),
  feed_entry_url: newsletterWebUrlSchema.nullish(),
  styling_mode: z
    .enum(NEWSLETTER_STYLING_MODES)
    .optional()
    .describe("plain sends your HTML unstyled."),
  track_engagement: z.boolean().optional(),
  add_utm_tags: z.boolean().optional(),
  subject_b: noControlString(200, "subject_b").nullish(),
  subject_test_percent: z
    .number()
    .int()
    .min(1)
    .max(25)
    .nullish()
    .describe("Percent of subscribers each subject goes to. Default 10."),
  subject_test_hours: z
    .number()
    .int()
    .min(1)
    .max(72)
    .nullish()
    .describe("Hours before the winner goes out. Default 4."),
  topics: z
    .array(z.string())
    .max(20)
    .optional()
    .describe("Up to 5 topics of 1 to 40 characters, each with a letter or digit."),
  author_id: idSchema.nullish().describe("From shipmail_list_audience_authors."),
} as const;

const NEWSLETTER_DRAFT_ONLY = "Changes only on a draft or future scheduled newsletter.";

export const createNewsletterInputSchema = z
  .object({
    ...newsletterDraftFieldsInputSchema,
    feed_entry_url: newsletterDraftFieldsInputSchema.feed_entry_url.describe(
      "Where feed readers link the title instead of the web archive.",
    ),
    track_engagement: newsletterDraftFieldsInputSchema.track_engagement.describe(
      "Omitted, uses the audience's track_engagement_default. validation_error when tracking is unavailable.",
    ),
    add_utm_tags: newsletterDraftFieldsInputSchema.add_utm_tags.describe(
      "Adds utm_ tags to links that have none. Off by default.",
    ),
    subject_b: newsletterDraftFieldsInputSchema.subject_b.describe(
      "A/B test subject. Each subject goes to subject_test_percent of subscribers; after subject_test_hours the one with more human clicks goes to the rest. Requires track_engagement.",
    ),
    idempotency_key: idempotencyKeySchema,
  })
  .refine(
    (value) =>
      Boolean(
        value.blocks?.length ||
        value.body_html?.trim() ||
        value.body_text?.trim() ||
        value.content_markdown?.trim(),
      ),
    {
      message: "At least one of blocks, body_html, body_text, or content_markdown is required.",
    },
  )
  .refine(hasOneNewsletterBodySource, { message: NEWSLETTER_ONE_BODY_SOURCE_MESSAGE });

const newsletterChangelogMediaInputSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("image"),
    url: publicHttpsUrlSchema,
    alt: noControlString(300, "alt").min(1),
    caption: noControlString(500, "caption").nullish(),
    link_url: newsletterLinkUrlSchema.nullish(),
  }),
  z.object({
    kind: z.literal("video"),
    video_url: newsletterVideoUrlSchema,
    thumbnail_url: publicHttpsUrlSchema,
    label: noControlString(160, "label").min(1),
  }),
]);

export const createNewsletterFromChangelogInputSchema = z.object({
  audience_id: idSchema,
  sender_identity_id: idSchema.describe("From shipmail_list_newsletter_sender_identities."),
  name: noControlString(160, "name").min(1),
  subject: noControlString(200, "subject").min(1),
  preview_text: noControlString(240, "preview_text").nullish(),
  tone: z.enum(["concise", "friendly", "technical"]).default("concise"),
  entries: z
    .array(
      z.object({
        title: noControlString(180, "title").min(1),
        body: noControlString(5000, "body").nullish(),
        url: newsletterLinkUrlSchema.nullish(),
        media: z.array(newsletterChangelogMediaInputSchema).max(6).optional(),
        cta_label: noControlString(120, "cta_label").nullish(),
        cta_url: newsletterLinkUrlSchema.nullish(),
      }),
    )
    .min(1)
    .max(40),
  final_cta: z
    .object({
      label: noControlString(120, "label").min(1),
      url: newsletterLinkUrlSchema,
      body: noControlString(1000, "body").nullish(),
    })
    .optional(),
  send_window_hours: z.number().int().min(1).max(24).optional(),
  archive_visibility: z
    .enum(NEWSLETTER_ARCHIVE_VISIBILITIES)
    .optional()
    .describe(NEWSLETTER_ARCHIVE_VISIBILITY_DESCRIPTION),
  publish_target: z
    .enum(NEWSLETTER_PUBLISH_TARGETS)
    .optional()
    .describe(NEWSLETTER_PUBLISH_TARGET_DESCRIPTION),
  view_in_browser: z.boolean().optional().describe(NEWSLETTER_VIEW_IN_BROWSER_DESCRIPTION),
  feed_entry_url: newsletterWebUrlSchema.nullish(),
  styling_mode: newsletterDraftFieldsInputSchema.styling_mode,
  idempotency_key: idempotencyKeySchema,
});

export const updateNewsletterInputSchema = z
  .object({
    id: idSchema,
    audience_id: newsletterDraftFieldsInputSchema.audience_id.optional(),
    sender_identity_id: idSchema.optional(),
    name: newsletterDraftFieldsInputSchema.name.optional(),
    subject: newsletterDraftFieldsInputSchema.subject.optional(),
    preview_text: newsletterDraftFieldsInputSchema.preview_text,
    body_html: newsletterDraftFieldsInputSchema.body_html,
    body_text: newsletterDraftFieldsInputSchema.body_text,
    blocks: newsletterDraftFieldsInputSchema.blocks,
    content_markdown: newsletterDraftFieldsInputSchema.content_markdown,
    send_window_hours: newsletterDraftFieldsInputSchema.send_window_hours,
    archive_visibility: newsletterDraftFieldsInputSchema.archive_visibility,
    publish_target: newsletterDraftFieldsInputSchema.publish_target,
    view_in_browser: newsletterDraftFieldsInputSchema.view_in_browser,
    feed_entry_url: newsletterDraftFieldsInputSchema.feed_entry_url,
    styling_mode: newsletterDraftFieldsInputSchema.styling_mode,
    track_engagement:
      newsletterDraftFieldsInputSchema.track_engagement.describe(NEWSLETTER_DRAFT_ONLY),
    add_utm_tags: newsletterDraftFieldsInputSchema.add_utm_tags.describe(NEWSLETTER_DRAFT_ONLY),
    subject_b: newsletterDraftFieldsInputSchema.subject_b.describe("null removes the test."),
    subject_test_percent: newsletterDraftFieldsInputSchema.subject_test_percent,
    subject_test_hours: newsletterDraftFieldsInputSchema.subject_test_hours,
    topics: newsletterDraftFieldsInputSchema.topics.describe(
      "Up to 5 topics of 1 to 40 characters, each with a letter or digit. [] removes them; a topics-only update also works on a sent issue.",
    ),
    author_id: newsletterDraftFieldsInputSchema.author_id,
    idempotency_key: idempotencyKeySchema,
  })
  .refine(
    (value) =>
      value.audience_id !== undefined ||
      value.sender_identity_id !== undefined ||
      value.name !== undefined ||
      value.subject !== undefined ||
      value.preview_text !== undefined ||
      value.body_html !== undefined ||
      value.body_text !== undefined ||
      value.blocks !== undefined ||
      value.content_markdown !== undefined ||
      value.send_window_hours !== undefined ||
      value.archive_visibility !== undefined ||
      value.publish_target !== undefined ||
      value.view_in_browser !== undefined ||
      value.feed_entry_url !== undefined ||
      value.styling_mode !== undefined ||
      value.track_engagement !== undefined ||
      value.add_utm_tags !== undefined ||
      value.subject_b !== undefined ||
      value.subject_test_percent !== undefined ||
      value.subject_test_hours !== undefined ||
      value.topics !== undefined ||
      value.author_id !== undefined,
    {
      message: "Provide at least one newsletter field to update.",
    },
  )
  .refine(hasOneNewsletterBodySource, { message: NEWSLETTER_ONE_BODY_SOURCE_MESSAGE });

export const listNewslettersInputSchema = paginationInputSchema;
export const listNewsletterAssetsInputSchema = paginationInputSchema.extend({
  kind: z.enum(["image", "video"]).optional(),
  q: z.string().max(120).optional(),
});
export const registerNewsletterAssetInputSchema = z.object({
  url: z.string().url().describe("A Shipmail-hosted image or video URL."),
  filename: z.string().max(255).optional(),
  thumbnail_url: z
    .string()
    .url()
    .optional()
    .describe("For a video, its Shipmail-hosted thumbnail URL."),
  idempotency_key: idempotencyKeySchema,
});
const newsletterAssetUploadContentTypeSchema = z.enum([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "video/webm",
]);
const newsletterImageUploadContentTypes: ReadonlySet<string> = new Set([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
export const uploadNewsletterAssetWithFileInputSchema = z
  .object({ file: openAiFileInputSchema })
  .strict();
export const newsletterAssetUploaderOutputSchema = z.object({
  ready: z.literal(true),
  filename: z.string(),
});
export const prepareNewsletterAssetUploadInputSchema = z
  .object({
    filename: noControlString(240, "filename")
      .min(1)
      .refine(
        (value) => !value.includes("..") && !value.includes("/") && !value.includes("\\"),
        "Invalid filename.",
      ),
    content_type: newsletterAssetUploadContentTypeSchema,
    size: z
      .number()
      .int()
      .min(1)
      .max(25 * 1024 * 1024),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (newsletterImageUploadContentTypes.has(value.content_type) && value.size > 5 * 1024 * 1024) {
      ctx.addIssue({
        code: "too_big",
        maximum: 5 * 1024 * 1024,
        origin: "number",
        inclusive: true,
        path: ["size"],
        message: "Newsletter images can be up to 5 MB.",
      });
    }
  });
const newsletterAssetUploadHeadersSchema = z.object({
  "Content-Type": newsletterAssetUploadContentTypeSchema,
  "If-None-Match": z.literal("*"),
});
const newsletterAssetUploadPreparationBaseSchema = z.object({
  filename: z.string(),
  content_type: newsletterAssetUploadContentTypeSchema,
  size: z.number().int(),
  sha256: z.string(),
  upload_url: z.url(),
  upload_method: z.literal("PUT"),
  upload_headers: newsletterAssetUploadHeadersSchema,
  complete_url: z.url(),
  complete_method: z.literal("POST"),
  expires_at: z.string(),
});
export const newsletterAssetUploadPreparationOutputSchema = z.object({
  prepared_upload: z.discriminatedUnion("kind", [
    newsletterAssetUploadPreparationBaseSchema.extend({ kind: z.literal("image") }),
    newsletterAssetUploadPreparationBaseSchema.extend({
      kind: z.literal("video"),
      thumbnail_upload_url: z.url(),
      thumbnail_upload_method: z.literal("PUT"),
      thumbnail_upload_headers: z.object({
        "Content-Type": z.literal("image/jpeg"),
        "If-None-Match": z.literal("*"),
      }),
    }),
  ]),
});
export const audienceDesignOutputSchema = z.object({ design: newsletterDesignStateSchema });
export const updateAudienceDesignInputSchema = z.object({
  id: idSchema,
  design: newsletterDesignSchema.describe("Replaces the whole draft."),
});

export const publishAudienceDesignInputSchema = newsletterDesignPublishSchema.extend({
  id: idSchema,
  expected_draft: newsletterDesignPublishSchema.shape.expected_draft.meta({
    description: "The complete draft design the user approved after previewing it.",
    [PUBLISH_SUMMARY]: true,
  }),
});

const previewDesignField = newsletterDesignSchema
  .optional()
  .meta({ description: NEWSLETTER_DESIGN_SUMMARY, [PUBLISH_SUMMARY]: true });
const previewViewsField = newsletterDesignPreviewSchema.shape.views.unwrap().optional();

/** What a picture tool returns as JSON. The pictures themselves are image content. */
const previewPicturesOutputFields = {
  images: z.array(newsletterPreviewImageSchema.omit({ data: true })),
  truncated: z.boolean(),
};

export const previewAudienceDesignInputSchema = z.object({
  id: idSchema,
  design: previewDesignField,
  layout: newsletterDesignPreviewSchema.shape.layout
    .unwrap()
    .optional()
    .describe("The sample content to show. Default modern."),
  views: previewViewsField.describe("Default desktop."),
});
export const audienceDesignPreviewOutputSchema = z.object({
  preview: newsletterDesignPreviewResultSchema
    .omit({ html: true })
    .extend(previewPicturesOutputFields),
});

export const previewNewsletterImagesInputSchema = z.object({
  id: idSchema,
  design: previewDesignField,
  views: previewViewsField.describe("Default desktop."),
});
export const newsletterPreviewImagesOutputSchema = z.object({
  preview: newsletterPreviewImagesSchema.extend(previewPicturesOutputFields),
});

export const listNewsletterStartingPointsInputSchema = z.object({
  kind: z.enum(NEWSLETTER_STARTING_POINT_KINDS),
  id: idSchema.optional().describe("Return only this one, with its blocks or design."),
  audience_id: idSchema.optional().describe("Keeps its logo and accent color in the designs."),
  cover: z.enum(["agentic", "saas", "playful", "developer"]).optional(),
  language: z.enum(["en", "fr", "es"]).optional(),
});
export const newsletterStartingPointsOutputSchema = z.object({
  data: z.array(newsletterStartingPointSchema),
});

export const audienceWebsiteOutputSchema = z.object({ website: newsletterWebsiteSchema });
export const updateAudienceWebsiteInputSchema = newsletterWebsiteUpdateSchema.extend({
  audience_id: idSchema,
  idempotency_key: idempotencyKeySchema,
});
export const previewAudienceWebsiteInputSchema = z.object({
  audience_id: idSchema,
  changes: newsletterWebsiteUpdateSchema.optional().meta({
    description: "The fields of shipmail_update_audience_website to try.",
    [PUBLISH_SUMMARY]: true,
  }),
  views: previewViewsField.describe("Also show the home page as pictures."),
});
export const audienceWebsitePreviewOutputSchema = z.object({
  preview: newsletterWebsitePreviewResultSchema.extend(previewPicturesOutputFields),
});
export const setAudienceWebsiteDomainInputSchema = newsletterWebsiteDomainSchema.extend({
  audience_id: idSchema,
  idempotency_key: idempotencyKeySchema,
});

export const audienceAuthorOutputSchema = z.object({ author: newsletterAuthorSchema });
export const audienceAuthorsOutputSchema = z.object({ data: z.array(newsletterAuthorSchema) });
export const createAudienceAuthorInputSchema = newsletterAuthorCreateSchema.extend({
  audience_id: idSchema,
  idempotency_key: idempotencyKeySchema,
});
export const updateAudienceAuthorInputSchema = newsletterAuthorUpdateSchema.extend({
  audience_id: idSchema,
  author_id: idSchema,
  idempotency_key: idempotencyKeySchema,
});
export const deleteAudienceAuthorInputSchema = z.object({
  audience_id: idSchema,
  author_id: idSchema,
});

export const previewNewsletterInputSchema = z.object({
  design: previewDesignField,
  id: idSchema,
  preview_as: z
    .discriminatedUnion("type", [
      z.object({ type: z.literal("sample") }).strict(),
      z
        .object({
          type: z.literal("subscriber"),
          subscriber_id: idSchema,
        })
        .strict(),
    ])
    .optional()
    .describe(
      "sample (default) uses sample values. subscriber renders one reader a send would reach; needs audiences:read.",
    ),
});
export const sendNewsletterTestInputSchema = z.object({
  id: idSchema,
  recipient_email: emailSchema,
  idempotency_key: idempotencyKeySchema,
});
export const scheduleNewsletterInputSchema = z.object({
  id: idSchema,
  scheduled_at: z.iso.datetime({ offset: true }).describe("ISO 8601 with offset."),
  limit: z
    .number()
    .int()
    .min(1)
    .nullish()
    .describe(
      "Send only to this many most engaged subscribers. The rest wait for shipmail_send_newsletter_to_more.",
    ),
  idempotency_key: idempotencyKeySchema,
});
export const sendNewsletterToMoreInputSchema = z.object({
  id: idSchema,
  count: z
    .number()
    .int()
    .min(1)
    .nullish()
    .describe("The next this many most engaged held subscribers. Omit for all."),
  idempotency_key: idempotencyKeySchema,
});

// --- Calendar ---

const CALENDAR_EVENT_STATUSES = ["confirmed", "tentative", "cancelled"] as const;
const CALENDAR_FREE_BUSY_STATUSES = ["free", "busy"] as const;
const CALENDAR_PRIVACIES = ["public", "private", "secret"] as const;
const CALENDAR_INVITATION_LANGUAGES = ["en", "fr", "es"] as const;
const RECURRENCE_FREQUENCIES = [
  "yearly",
  "monthly",
  "weekly",
  "daily",
  "hourly",
  "minutely",
  "secondly",
] as const;
const WEEKDAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"] as const;

// A local date-time with no offset, e.g. "2026-07-10T14:00:00".
const localDateTimeSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/,
    "Must be a local date-time (YYYY-MM-DDTHH:MM:SS).",
  );
// An ISO 8601 duration, e.g. "PT1H", "P1D".
const isoDurationSchema = z.string().regex(/^[-+]?P/, "Must be an ISO 8601 duration (e.g. PT1H).");
// A UTC instant for time-range queries.
const utcInstantSchema = z.string().min(1).max(64).describe("UTC instant (ISO 8601).");
const ianaTimeZoneSchema = z.string().min(1).max(64);

export const recurrenceNDaySchema = z.object({
  day: z.enum(WEEKDAYS),
  nth_of_period: z.number().int().optional(),
});

export const recurrenceSchema = z.object({
  frequency: z.enum(RECURRENCE_FREQUENCIES),
  interval: z.number().int().min(1).optional(),
  count: z.number().int().min(1).optional(),
  until: z.string().optional(),
  by_day: z.array(recurrenceNDaySchema).optional(),
});

export const reminderSchema = z.object({
  minutes_before: z.number().int().min(0),
});

const calendarPersonSchema = z.object({ email: z.string(), name: z.string().nullable() });
const calendarAttendeeSchema = calendarPersonSchema.extend({
  status: z.enum(["needs-action", "accepted", "declined", "tentative"]),
});
const calendarInvitationLanguageSchema = z.enum(CALENDAR_INVITATION_LANGUAGES);

export const calendarEventSchema = z.object({
  object: z.literal("calendar_event"),
  id: z.string(),
  revision: z.string(),
  mailbox: z.string(),
  calendar_id: z.string().nullable(),
  uid: z.string().nullable(),
  title: z.string().nullable(),
  invitation_language: calendarInvitationLanguageSchema,
  description: z.string().nullable(),
  location: z.string().nullable(),
  video_url: z.string().nullable(),
  all_day: z.boolean(),
  start: z.string(),
  end: z.string(),
  timezone: z.string().nullable(),
  duration: z.string().nullable(),
  status: z.enum(CALENDAR_EVENT_STATUSES).nullable(),
  free_busy_status: z.enum(CALENDAR_FREE_BUSY_STATUSES).nullable(),
  privacy: z.enum(CALENDAR_PRIVACIES).nullable(),
  color: z.string().nullable(),
  recurrence: recurrenceSchema.nullable(),
  recurrence_id: z.string().nullable(),
  reminders: z.array(reminderSchema),
  organizer: calendarPersonSchema.nullable(),
  attendees: z.array(calendarAttendeeSchema),
  created_at: z.string().nullable(),
  updated_at: z.string().nullable(),
  read_only: z
    .boolean()
    .optional()
    .describe(
      "True for an event of a subscribed calendar (an xevt_ id): only free_busy_status can be updated, and its title is null unless the calendar shows titles.",
    ),
});

export const calendarSchema = z.object({
  object: z.literal("calendar"),
  id: z
    .string()
    .describe(
      "A mailbox calendar id, or an xcal_ id for a subscribed calendar. Pass it as calendar_id to list its events.",
    ),
  kind: z
    .enum(["mailbox", "subscription"])
    .describe(
      "mailbox: one of the mailbox's own calendars. subscription: a read-only calendar the mailbox owner subscribed to.",
    ),
  mailbox: z.string(),
  name: z.string(),
  color: z.string().nullable(),
  is_default: z.boolean(),
  read_only: z.boolean(),
  blocks_time: z
    .boolean()
    .optional()
    .describe("Subscriptions only. Whether its events take the owner's time by default."),
  shows_titles: z
    .boolean()
    .optional()
    .describe("Subscriptions only. When false, every event title is null."),
  status: z
    .enum(["pending", "active"])
    .optional()
    .describe("Subscriptions only. pending until the first successful refresh."),
  events_ready: z
    .boolean()
    .optional()
    .describe("Subscriptions only. Whether its events can be listed."),
  last_synced_at: z
    .string()
    .nullable()
    .optional()
    .describe("Subscriptions only. When the last refresh succeeded."),
  sync_failing: z
    .boolean()
    .optional()
    .describe(
      "Subscriptions only. True when the last refresh failed; the last good events are kept.",
    ),
});

export const calendarsOutputSchema = z.object({ data: z.array(calendarSchema) });

export const calendarInvitationOutcomeSchema = z.object({
  recipient: z.string(),
  status: z.enum(["sent", "failed", "unknown"]),
});

export const calendarInvitationSkipSchema = z.object({
  recipient: z.string(),
  reason: z
    .string()
    .describe(
      "send_invitations_false (create) or send_guest_updates_false (update): the request turned sending off.",
    ),
});

export const calendarEventMutationSchema = calendarEventSchema.extend({
  invitation_outcomes: z.array(calendarInvitationOutcomeSchema),
  invitation_skipped: z
    .array(calendarInvitationSkipSchema)
    .optional()
    .describe("Attendees who were not emailed because the request turned sending off."),
  invitation_failures: z.array(z.string()),
});

export const calendarAvailabilitySlotSchema = z.object({
  start: z.string(),
  end: z.string(),
});

export const calendarAvailabilitySchema = z.object({
  object: z.literal("calendar_availability"),
  mailbox: z.string(),
  from: z.string(),
  to: z.string(),
  duration_minutes: z.number(),
  timezone: z.string(),
  slots: z.array(calendarAvailabilitySlotSchema),
});

export const automationTriggerSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("email_received"), mailbox_ids: z.array(idSchema).min(1).max(100) }),
  z.object({
    type: z.literal("scheduled"),
    cron: noControlString(100, "cron").min(9),
    time_zone: noControlString(100, "time zone").min(1),
  }),
  z.object({ type: z.literal("manual"), mailbox_ids: z.array(idSchema).min(1).max(100) }),
  z.object({
    type: z.literal("thread_state"),
    mailbox_ids: z.array(idSchema).min(1).max(100),
    state: z.literal("no_reply_after"),
    duration_minutes: z.number().int().min(15).max(525_600),
  }),
]);

export const automationConditionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("sender_address"), addresses: z.array(emailSchema).min(1).max(100) }),
  z.object({
    type: z.literal("sender_domain"),
    domains: z.array(noControlString(253, "sender domain").min(1)).min(1).max(100),
  }),
  z.object({
    type: z.literal("subject_contains"),
    values: z.array(noControlString(200, "subject value").min(1)).min(1).max(100),
  }),
  z.object({ type: z.literal("has_attachment"), value: z.boolean() }),
  z.object({
    type: z.literal("semantic_positive_match"),
    instruction: noControlString(1_000, "semantic instruction").min(1),
    minimum_confidence: z.number().min(0.5).max(1),
  }),
]);

export const automationActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("create_reply_draft"),
    instruction: noControlString(2_000, "draft instruction").min(1),
  }),
  z.object({
    type: z.literal("reply_to_trigger_sender"),
    instruction: noControlString(2_000, "reply instruction").min(1),
  }),
  z.object({ type: z.literal("archive_trigger_message") }),
  z.object({
    type: z.literal("move_trigger_message"),
    mailbox_id: idSchema,
    destination_folder_id: idSchema,
  }),
  z.object({ type: z.literal("set_trigger_read_state"), is_read: z.boolean() }),
  z.object({ type: z.literal("set_trigger_star_state"), is_starred: z.boolean() }),
  z.object({
    type: z.literal("generate_mail_report"),
    metric: z.enum(["received", "sent", "unread"] as const),
    lookback_minutes: z.number().int().min(15).max(525_600),
  }),
]);

export const automationDefinitionSchema = z
  .object({
    trigger: automationTriggerSchema,
    conditions: z.array(automationConditionSchema).max(20),
    actions: z.array(automationActionSchema).min(1).max(10),
    mode: z.enum(["draft", "send"] as const),
    scope: z.object({
      mailbox_ids: z.array(idSchema).min(1).max(100),
      calendar_addresses: z.array(emailSchema).max(100),
    }),
  })
  .superRefine((definition, context) => {
    const semantic = definition.conditions.some(
      (condition) => condition.type === "semantic_positive_match",
    );
    const placement = definition.actions.some((action) =>
      [
        "archive_trigger_message",
        "move_trigger_message",
        "set_trigger_read_state",
        "set_trigger_star_state",
      ].includes(action.type),
    );
    const messageAction = definition.actions.some((action) =>
      [
        "create_reply_draft",
        "reply_to_trigger_sender",
        "archive_trigger_message",
        "move_trigger_message",
        "set_trigger_read_state",
        "set_trigger_star_state",
      ].includes(action.type),
    );
    if (definition.mode === "send" && definition.trigger.type !== "email_received") {
      context.addIssue({
        code: "custom",
        message: "Send mode requires email_received.",
        path: ["mode"],
      });
    }
    if (definition.mode === "send" && semantic) {
      context.addIssue({
        code: "custom",
        message: "Send mode cannot use semantic conditions.",
        path: ["conditions"],
      });
    }
    if (definition.trigger.type === "email_received" && !semantic && placement) {
      context.addIssue({
        code: "custom",
        message:
          "Deterministic placement belongs in mailbox rules unless a semantic condition gates it.",
        path: ["actions"],
      });
    }
    if (
      messageAction &&
      definition.trigger.type !== "email_received" &&
      definition.trigger.type !== "thread_state"
    ) {
      context.addIssue({
        code: "custom",
        message: "Message actions need an email or thread-state trigger.",
        path: ["actions"],
      });
    }
    if (
      definition.trigger.type === "email_received" &&
      definition.actions.some((action) => action.type === "generate_mail_report")
    ) {
      context.addIssue({
        code: "custom",
        message: "Mail reports need a scheduled or manual trigger.",
        path: ["actions"],
      });
    }
    if (definition.mode === "send") {
      const replies = definition.actions.filter(
        (action) => action.type === "reply_to_trigger_sender",
      );
      if (replies.length !== 1 || definition.actions.length !== 1) {
        context.addIssue({
          code: "custom",
          message: "Send mode supports exactly one automatic reply action.",
          path: ["actions"],
        });
      }
    }
  });

export const automationRunSummarySchema = z.object({
  object: z.literal("automation_run"),
  id: z.string(),
  status: z.enum([
    "queued",
    "running",
    "completed",
    "failed",
    "degraded",
    "cancelled",
    "skipped",
  ] as const),
  error_code: z.string().nullable(),
  created_at: z.string(),
});

export const automationRunSchema = z.object({
  object: z.literal("automation_run"),
  id: z.string(),
  automation_id: z.string(),
  status: z.literal("queued"),
});

const automationBlockedReasonsSchema = z
  .array(z.string())
  .describe(
    "Why it would not run, empty when it would: automation_not_active, no_active_version, invalid_definition, policy_version_outdated, trigger_mailbox_outside_scope, owner_unavailable, message_not_live, mailbox_not_in_trigger, own_message and message_in_junk (test results only), models_disabled, model_budget_exhausted.",
  );

const automationSendDegradedReasonsSchema = z
  .array(z.string())
  .describe(
    "Runs, but writes drafts instead of sending: automatic_send_disabled (automatic sending is off), writing_style_required (the writing style it drafts with (pinned when it was saved) has not passed its check), automatic_send_reply_to_differs (test results only: a reply to the message goes to someone other than its sender alone, such as a Reply-To address). Empty unless a Send-mode automation would only draft.",
  );

export const automationSchema = z.object({
  object: z.literal("automation"),
  id: z.string(),
  name: z.string(),
  status: z.enum(["active", "paused", "disabled"] as const),
  version_id: z.string(),
  version: z.number().int(),
  definition: automationDefinitionSchema,
  last_run: automationRunSummarySchema.nullable(),
  next_run_at: z.string().nullable(),
  runnable: z.boolean().describe("True when blocked_reasons is empty: it would run now."),
  blocked_reasons: automationBlockedReasonsSchema,
  send_degraded_reasons: automationSendDegradedReasonsSchema,
  created_at: z.string(),
  updated_at: z.string(),
});

export const automationTestSchema = z.object({
  object: z.literal("automation_test"),
  automation_id: z.string(),
  mailbox_id: z.string(),
  message_id: z.string(),
  runnable: z.boolean(),
  blocked_reasons: automationBlockedReasonsSchema,
  send_degraded_reasons: automationSendDegradedReasonsSchema,
  conditions: z.array(
    z.object({
      index: z.number().int(),
      type: z.string(),
      matched: z.boolean().nullable().describe("Null when the condition was not evaluated."),
      confidence: z.number().nullable(),
      not_evaluated_reason: z
        .string()
        .nullable()
        .describe(
          "earlier_condition_failed, own_message, models_disabled, model_budget_exhausted or classifier_failed.",
        ),
    }),
  ),
  conditions_matched: z.boolean().nullable(),
  would_run: z.boolean(),
  mode: z.enum(["draft", "send"] as const),
  actions: z.array(z.object({ index: z.number().int(), type: z.string() })),
  model_calls: z
    .number()
    .int()
    .describe("Classifier calls made; they count against the AI budget."),
});

export const testAutomationInputSchema = z
  .object({
    id: idSchema,
    mailbox_id: idSchema.describe("Mailbox holding the message."),
    message_id: noControlString(256, "message_id").min(1),
  })
  .strict();

export const automationByIdInputSchema = z.object({ id: idSchema });
export const createAutomationInputSchema = z.object({
  name: noControlString(100, "automation name").min(1),
  definition: automationDefinitionSchema,
  idempotency_key: idempotencyKeySchema,
});
export const updateAutomationInputSchema = z
  .object({
    id: idSchema,
    name: noControlString(100, "automation name").min(1).optional(),
    definition: automationDefinitionSchema.optional(),
    status: z.enum(["active", "paused", "disabled"] as const).optional(),
    idempotency_key: idempotencyKeySchema,
  })
  .refine(
    (value) =>
      value.name !== undefined || value.definition !== undefined || value.status !== undefined,
    "Provide name, definition, or status.",
  );
export const runAutomationInputSchema = z.object({
  id: idSchema,
  idempotency_key: idempotencyKeySchema,
});
export const automationOutputSchema = z.object({ automation: automationSchema });
export const automationTestOutputSchema = z.object({ automation_test: automationTestSchema });
export const automationsOutputSchema = z.object({ data: z.array(automationSchema) });
export const automationRunOutputSchema = z.object({ automation_run: automationRunSchema });

const bookingPageQuestionSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.enum(BOOKING_PAGE_QUESTION_TYPES),
  required: z.boolean(),
});

const bookingPageTimeIntervalSchema = z.object({
  start_minutes: z.number(),
  end_minutes: z.number(),
});

const bookingPageWeeklyIntervalSchema = bookingPageTimeIntervalSchema.extend({ day: z.number() });

const bookingPageDateOverrideSchema = z.object({
  start_date: z.string(),
  end_date: z.string(),
  intervals: z.array(bookingPageTimeIntervalSchema),
});

export const bookingPageSchema = z.object({
  object: z.literal("booking_page"),
  id: z.string(),
  mailbox: z.string(),
  slug: z.string(),
  url: z.string().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  duration_minutes: z.number(),
  availability_days: z.array(z.number()),
  window_start_minutes: z.number(),
  window_end_minutes: z.number(),
  timezone: z.string(),
  lock_timezone: z.boolean(),
  buffer_minutes: z.number(),
  minimum_notice_minutes: z.number(),
  max_advance_days: z.number(),
  zoom_cloud_recording: z.boolean(),
  zoom_meeting_summary: z.boolean(),
  last_bookable_date: z.iso.date().nullable(),
  redirect_url: z.string().nullable(),
  conferencing_provider: z.enum(CONFERENCING_PROVIDER_IDS).nullable(),
  active: z.boolean(),
  additional_attendees: z.array(z.string()),
  notify_host: z.boolean(),
  require_email_verification: z.boolean(),
  questions: z.array(bookingPageQuestionSchema),
  duration_options: z.array(z.number()),
  weekly_hours: z.array(bookingPageWeeklyIntervalSchema),
  date_overrides: z.array(bookingPageDateOverrideSchema),
  max_bookings_per_day: z.number().nullable(),
  max_bookings_per_week: z.number().nullable(),
  reminder_minutes_before: z.number().int().nullable(),
  reminders_minutes_before: bookingReminderOffsetsSchema.optional(),
  follow_up_minutes_after: z.literal(BOOKING_PAGE_FOLLOW_UP_MINUTES).nullable(),
  follow_up_message: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const BOOKING_LINK_STATUSES = ["open", "booked", "expired", "revoked"] as const;

const bookingLinkRangeSchema = z.object({ start: z.string(), end: z.string() });

export const bookingLinkSchema = z.object({
  object: z.literal("booking_link"),
  id: z.string(),
  mailbox: z.string(),
  slug: z.string(),
  url: z.string().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  duration_minutes: z.number(),
  timezone: z.string(),
  offered_ranges: z.array(bookingLinkRangeSchema).nullable(),
  source_page_id: z.string().nullable(),
  buffer_minutes: z.number(),
  minimum_notice_minutes: z.number(),
  conferencing_provider: z.enum(CONFERENCING_PROVIDER_IDS).nullable(),
  max_bookings: z.number().nullable(),
  bookings_count: z.number(),
  expires_at: z.string().nullable(),
  status: z.enum(BOOKING_LINK_STATUSES),
  created_at: z.string(),
});

export const calendarEventOutputSchema = z.object({ event: calendarEventSchema });
export const calendarEventMutationOutputSchema = z.object({ event: calendarEventMutationSchema });
export const calendarEventsOutputSchema = z.object({
  data: z.array(calendarEventSchema),
  pagination: paginationSchema,
});
export const calendarAvailabilityOutputSchema = z.object({
  availability: calendarAvailabilitySchema,
});
const bookingSettingsSchema = z.object({
  accent: z
    .union([z.literal("ink"), z.string().regex(/^#[0-9a-fA-F]{6}$/)])
    .describe('"ink" or a hex colour such as "#2563eb".'),
  corners: z.enum(["round", "soft", "square"]),
  show_badge: z.boolean(),
  embed_allowed_sites: z.array(z.string()).max(10),
});

export const bookingSettingsOutputSchema = z.object({
  booking_settings: z.object({
    object: z.literal("booking_settings"),
    entitled: z.boolean(),
    saved: bookingSettingsSchema,
    effective: bookingSettingsSchema,
  }),
});

export const updateBookingSettingsInputSchema = bookingSettingsSchema
  .partial()
  .extend({ idempotency_key: idempotencyKeySchema })
  .strict();

export const bookingPageOutputSchema = z.object({ booking_page: bookingPageSchema });
export const bookingPageSlotsSchema = z.object({
  object: z.literal("booking_page_slots"),
  booking_page_id: z.string(),
  timezone: z.string(),
  duration_minutes: z.number(),
  from: z.string(),
  to: z.string(),
  slots: z.array(calendarAvailabilitySlotSchema),
});
export const bookingPageSlotsOutputSchema = z.object({
  booking_page_slots: bookingPageSlotsSchema,
});
export const bookingPagesOutputSchema = z.object({
  data: z.array(bookingPageSchema),
  pagination: paginationSchema,
});

export const bookingLinkOutputSchema = z.object({ booking_link: bookingLinkSchema });
export const bookingLinksOutputSchema = z.object({
  data: z.array(bookingLinkSchema),
  pagination: paginationSchema,
});

const recurrenceInputSchema = z.object({
  frequency: z.enum(RECURRENCE_FREQUENCIES),
  interval: z.number().int().min(1).optional(),
  count: z.number().int().min(1).optional(),
  until: localDateTimeSchema.optional(),
  by_day: z
    .array(z.object({ day: z.enum(WEEKDAYS), nth_of_period: z.number().int().optional() }))
    .max(7)
    .optional(),
});

const reminderInputSchema = z.object({
  minutes_before: z.number().int().min(0).max(40_320),
});

const attendeeInputSchema = z.object({
  email: emailSchema,
  name: noControlString(255, "attendee name").optional(),
});

const mailboxAddressInputSchema = emailSchema;
const calendarOperationKeySchema = z
  .string()
  .min(16)
  .max(200)
  .regex(/^[A-Za-z0-9._:-]+$/)
  .describe("Retry key for this exact payload.");
const calendarRevisionSchema = z
  .string()
  .regex(/^[a-f0-9]{64}$/)
  .describe("The event revision you last read.");

export const listCalendarsInputSchema = z.object({
  mailbox: mailboxAddressInputSchema,
});

export const listCalendarEventsInputSchema = paginationInputSchema.extend({
  mailbox: mailboxAddressInputSchema,
  from: utcInstantSchema,
  to: utcInstantSchema,
  expand: z.boolean().optional().describe("Expand recurring events into occurrences."),
  calendar_id: calendarIdInputSchema
    .optional()
    .describe("Mailbox calendar or xcal_ subscription (single occurrences only, omit q)."),
  q: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .optional()
    .describe(
      "Word prefixes in title, description, location or attendees. Indexing takes minutes.",
    ),
});

export const getCalendarEventInputSchema = z.object({
  id: calendarEventIdInputSchema,
  mailbox: mailboxAddressInputSchema,
});

export const deleteCalendarEventInputSchema = z.object({
  id: calendarEventIdInputSchema,
  mailbox: mailboxAddressInputSchema,
});

export const createCalendarEventInputSchema = z.object({
  mailbox: mailboxAddressInputSchema,
  operation_key: calendarOperationKeySchema.optional(),
  send_invitations: z.boolean().default(true).describe("Email invitations to attendees."),
  calendar_id: calendarIdInputSchema.optional(),
  title: noControlString(1024, "title").min(1),
  invitation_language: calendarInvitationLanguageSchema.optional(),
  start: localDateTimeSchema.describe("Local YYYY-MM-DDTHH:MM:SS in timezone."),
  description: noControlString(32768, "description").optional(),
  timezone: ianaTimeZoneSchema
    .optional()
    .describe(
      "Defaults to the credential owner's calendar zone, then the organization's, then Etc/UTC.",
    ),
  duration: isoDurationSchema.optional().describe("ISO 8601, such as PT1H."),
  all_day: z.boolean().optional(),
  location: noControlString(1024, "location").optional(),
  conferencing_provider: z
    .literal("google_meet")
    .optional()
    .describe("Requires connected mailbox and operation_key. Omit video_url."),
  video_url: z.string().max(2048).optional(),
  color: noControlString(64, "color").optional(),
  status: z.enum(CALENDAR_EVENT_STATUSES).optional(),
  free_busy_status: z.enum(CALENDAR_FREE_BUSY_STATUSES).optional(),
  privacy: z.enum(CALENDAR_PRIVACIES).optional(),
  recurrence: recurrenceInputSchema.optional(),
  reminders: z.array(reminderInputSchema).max(5).optional(),
  attendees: z.array(attendeeInputSchema).max(19).optional(),
  idempotency_key: idempotencyKeySchema,
});

export const updateCalendarEventInputSchema = z.object({
  id: calendarEventIdInputSchema,
  mailbox: mailboxAddressInputSchema,
  operation_key: calendarOperationKeySchema.optional(),
  expected_revision: calendarRevisionSchema.optional(),
  send_guest_updates: z.boolean().default(true).describe("Email scheduling updates to attendees."),
  title: noControlString(1024, "title").min(1).optional(),
  invitation_language: calendarInvitationLanguageSchema.optional(),
  description: noControlString(32768, "description").nullish(),
  start: localDateTimeSchema.optional(),
  timezone: ianaTimeZoneSchema.nullish(),
  duration: isoDurationSchema.optional(),
  all_day: z.boolean().optional(),
  location: noControlString(1024, "location").nullish(),
  video_url: z.string().max(2048).nullish(),
  color: noControlString(64, "color").optional(),
  status: z.enum(CALENDAR_EVENT_STATUSES).optional(),
  free_busy_status: z.enum(CALENDAR_FREE_BUSY_STATUSES).optional(),
  privacy: z.enum(CALENDAR_PRIVACIES).optional(),
  recurrence: recurrenceInputSchema.nullish(),
  reminders: z.array(reminderInputSchema).max(5).nullish(),
  attendees: z.array(attendeeInputSchema).max(19).optional(),
  idempotency_key: idempotencyKeySchema,
});

export const calendarAvailabilityInputSchema = z.object({
  mailbox: mailboxAddressInputSchema,
  from: utcInstantSchema,
  to: utcInstantSchema,
  duration: z.number().int().min(5).max(480).default(30).describe("Minutes."),
  interval: z.number().int().min(5).max(480).optional().describe("Minutes between slot starts."),
  timezone: ianaTimeZoneSchema
    .optional()
    .describe(
      "Zone of the window. Defaults to the credential owner's calendar zone, then the organization's, then Etc/UTC.",
    ),
  days: z
    .array(z.number().int().min(0).max(6))
    .max(7)
    .optional()
    .describe("0 = Sunday. Default Monday to Friday."),
  window_start: z.number().int().min(0).max(1440).optional().describe("Minutes from midnight."),
  window_end: z.number().int().min(0).max(1440).optional().describe("Minutes from midnight."),
  buffer: z.number().int().min(0).max(240).optional(),
  minimum_notice: z.number().int().min(0).optional(),
});

export const listBookingPagesInputSchema = paginationInputSchema;
export const bookingPageByIdInputSchema = z.object({ id: idSchema });
export const getBookingPageSlotsInputSchema = z.object({
  id: idSchema,
  from: utcInstantSchema.optional().describe("Defaults to now."),
  to: utcInstantSchema.optional().describe("Default horizon end. Max 62 days from start."),
  duration: z
    .number()
    .int()
    .min(5)
    .max(480)
    .optional()
    .describe("Offered length. Default duration_minutes."),
});

const bookingSlugSchema = z
  .string()
  .min(1)
  .max(48)
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, "Slug must be lowercase letters, numbers, hyphens.");

const bookingPageQuestionInputSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Question id must be 1-40 characters of [A-Za-z0-9_-].")
    .optional()
    .describe("Omit if new."),
  label: noControlString(120, "label").min(1),
  type: z.enum(BOOKING_PAGE_QUESTION_TYPES).describe("text 500 chars, long_text 2000."),
  required: z.boolean().optional(),
});

const minuteOfDaySchema = z.number().int().min(0).max(1440);

const bookingPageTimeIntervalInputSchema = z.object({
  start_minutes: minuteOfDaySchema.max(1439),
  end_minutes: minuteOfDaySchema.min(1),
});

const bookingPageSchedulingInputShape = {
  duration_options: z.array(z.number().int().min(5).max(480)).max(6).optional(),
  weekly_hours: z
    .array(
      bookingPageTimeIntervalInputSchema.extend({
        day: z.number().int().min(0).max(6),
      }),
    )
    .nullish(),
  date_overrides: z
    .array(
      z.object({
        start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD."),
        end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD."),
        intervals: z.array(bookingPageTimeIntervalInputSchema).max(4),
      }),
    )
    .max(100)
    .optional(),
  max_bookings_per_day: z.number().int().min(1).max(100).nullish(),
  max_bookings_per_week: z.number().int().min(1).max(100).nullish(),
  reminder_minutes_before: z
    .union([z.literal(BOOKING_PAGE_REMINDER_MINUTES), bookingReminderOffsetsSchema])
    .nullish()
    .describe("[] or null turns reminders off."),
  follow_up_minutes_after: z
    .literal(BOOKING_PAGE_FOLLOW_UP_MINUTES)
    .nullish()
    .describe("null turns it off."),
  follow_up_message: z.string().max(2000).nullish(),
};

const bookingPageCopyOptions = {
  zoom_cloud_recording: z.boolean().optional().describe("False uses Zoom defaults."),
  zoom_meeting_summary: z.boolean().optional().describe("False uses Zoom defaults."),
  last_bookable_date: z.iso.date().nullish().describe("Inclusive local date. Null clears."),
  redirect_url: z
    .url({ protocol: /^https$/ })
    .max(2048)
    .nullish()
    .describe("Paid/trial HTTPS URL. Null confirms."),
};

const describedBookingPageSchedulingInputShape = {
  ...bookingPageCopyOptions,
  ...bookingPageSchedulingInputShape,
  duration_options: bookingPageSchedulingInputShape.duration_options.describe(
    "Unique, must include duration_minutes. [] for default.",
  ),
  weekly_hours: bookingPageSchedulingInputShape.weekly_hours.describe(
    "Overrides window. ≤4 disjoint slots/day. Sunday=0.",
  ),
  date_overrides: bookingPageSchedulingInputShape.date_overrides.describe(
    "Replaces every override. Disjoint local dates ≤366 days. Empty intervals close dates. [] clears.",
  ),
  max_bookings_per_day:
    bookingPageSchedulingInputShape.max_bookings_per_day.describe("Page zone. Null uncaps."),
  max_bookings_per_week:
    bookingPageSchedulingInputShape.max_bookings_per_week.describe("Mon-Sun. Null uncaps."),
  reminder_minutes_before: bookingPageSchedulingInputShape.reminder_minutes_before.describe(
    "Unique. [] or null disables.",
  ),
  follow_up_minutes_after: bookingPageSchedulingInputShape.follow_up_minutes_after.describe(
    "Needs saved or supplied follow_up_message. Null disables.",
  ),
} as const;

export const createBookingPageInputSchema = z.object({
  name: noControlString(120, "name").min(1),
  mailbox: mailboxAddressInputSchema,
  slug: bookingSlugSchema,
  duration_minutes: z.number().int().min(5).max(480),
  availability_days: z
    .array(z.number().int().min(0).max(6))
    .min(1)
    .max(7)
    .optional()
    .describe("Sunday=0."),
  window_start_minutes: z.number().int().min(0).max(1440).optional(),
  window_end_minutes: z.number().int().min(0).max(1440).optional(),
  timezone: ianaTimeZoneSchema,
  lock_timezone: z.boolean().optional().describe("Enforce page timezone."),
  description: noControlString(2000, "description").nullish(),
  buffer_minutes: z.number().int().min(0).max(240).optional(),
  minimum_notice_minutes: z.number().int().min(0).optional(),
  max_advance_days: z.number().int().min(1).max(365).optional(),
  conferencing_provider: z
    .enum(CONFERENCING_PROVIDER_IDS)
    .nullish()
    .describe("Connect to mailbox first."),
  active: z.boolean().optional(),
  additional_attendees: z.array(emailSchema).max(10).optional(),
  notify_host: z.boolean().optional().describe("Email changes. Default true."),
  require_email_verification: z
    .boolean()
    .optional()
    .describe("Email code on page/links. Default false."),
  questions: z.array(bookingPageQuestionInputSchema).max(10).optional(),
  ...describedBookingPageSchedulingInputShape,
  idempotency_key: idempotencyKeySchema,
});

export const duplicateBookingPageInputSchema = z.strictObject({
  id: idSchema,
  name: noControlString(120, "name").min(1).optional(),
  slug: bookingSlugSchema.optional(),
  ...bookingPageCopyOptions,
  idempotency_key: idempotencyKeySchema,
});

export const updateBookingPageInputSchema = z.object({
  id: idSchema,
  name: noControlString(120, "name").min(1).optional(),
  mailbox: mailboxAddressInputSchema.optional(),
  slug: bookingSlugSchema.optional(),
  duration_minutes: z.number().int().min(5).max(480).optional(),
  availability_days: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
  window_start_minutes: z.number().int().min(0).max(1440).optional(),
  window_end_minutes: z.number().int().min(0).max(1440).optional(),
  timezone: ianaTimeZoneSchema.optional(),
  lock_timezone: z.boolean().optional(),
  description: noControlString(2000, "description").nullish(),
  buffer_minutes: z.number().int().min(0).max(240).optional(),
  minimum_notice_minutes: z.number().int().min(0).optional(),
  max_advance_days: z.number().int().min(1).max(365).optional(),
  conferencing_provider: z
    .enum(CONFERENCING_PROVIDER_IDS)
    .nullish()
    .describe("Connect to mailbox first."),
  active: z.boolean().optional(),
  additional_attendees: z.array(emailSchema).max(10).optional(),
  notify_host: z.boolean().optional(),
  require_email_verification: z.boolean().optional(),
  questions: z
    .array(bookingPageQuestionInputSchema)
    .max(10)
    .optional()
    .describe("Keep question IDs. [] clears."),
  ...describedBookingPageSchedulingInputShape,
  idempotency_key: idempotencyKeySchema,
});

export const listBookingLinksInputSchema = paginationInputSchema.extend({
  status: z.enum(BOOKING_LINK_STATUSES).optional(),
});
export const bookingLinkByIdInputSchema = z.object({ id: idSchema });
export const revokeBookingLinkInputSchema = bookingLinkByIdInputSchema.extend({
  idempotency_key: idempotencyKeySchema,
});

const bookingLinkRangeInputSchema = z.object({
  start: utcInstantSchema,
  end: utcInstantSchema.describe("After start."),
});
const BOOKING_LINK_RANGES_DESCRIPTION =
  "Starts later, spans at least duration_minutes, ends within 90 days.";
const bookingLinkRangesInputSchema = z
  .array(bookingLinkRangeInputSchema)
  .min(1)
  .max(50)
  .describe(BOOKING_LINK_RANGES_DESCRIPTION);
const bookingLinkMaxBookingsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .nullable()
  .describe("null for unlimited bookings.");
const bookingLinkSourcePageSchema = idSchema
  .nullable()
  .describe("Supplies hours without offered_ranges.");
const bookingLinkExpiresAtSchema = utcInstantSchema.nullable().describe("null: never expires.");

export const createBookingLinkInputSchema = z.object({
  prefill: z
    .strictObject({
      name: z.string().min(1).max(120).optional(),
      email: z.string().email().max(320).optional(),
      answers: z.record(z.string().max(40), z.string().max(2000)).optional(),
    })
    .optional()
    .describe(
      "Anyone with the open link can edit these defaults for 30 days from creation. Use source question IDs.",
    ),
  metadata: z
    .record(z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,39}$/), z.string().min(1).max(200))
    .optional()
    .describe("Up to 10 booking.created fields. Overrides guest metadata."),
  name: noControlString(120, "name").min(1),
  mailbox: mailboxAddressInputSchema,
  duration_minutes: z.number().int().min(5).max(480),
  timezone: ianaTimeZoneSchema,
  offered_ranges: bookingLinkRangesInputSchema.optional(),
  source_page_id: bookingLinkSourcePageSchema.optional(),
  description: noControlString(2000, "description").nullish(),
  buffer_minutes: z.number().int().min(0).max(240).optional(),
  minimum_notice_minutes: z.number().int().min(0).max(43_200).optional(),
  conferencing_provider: z
    .enum(CONFERENCING_PROVIDER_IDS)
    .nullish()
    .describe("Connect to mailbox first."),
  max_bookings: bookingLinkMaxBookingsSchema.optional().describe("Default 1. null for unlimited."),
  expires_at: bookingLinkExpiresAtSchema.optional(),
  idempotency_key: idempotencyKeySchema,
});

export const updateBookingLinkInputSchema = z.object({
  id: idSchema,
  name: noControlString(120, "name").min(1).optional(),
  mailbox: mailboxAddressInputSchema.optional(),
  duration_minutes: z.number().int().min(5).max(480).optional(),
  timezone: ianaTimeZoneSchema.optional(),
  offered_ranges: bookingLinkRangesInputSchema
    .nullable()
    .optional()
    .describe(
      `Replaces every range. ${BOOKING_LINK_RANGES_DESCRIPTION} null restores source hours.`,
    ),
  source_page_id: bookingLinkSourcePageSchema.optional(),
  description: noControlString(2000, "description").nullish(),
  buffer_minutes: z.number().int().min(0).max(240).optional(),
  minimum_notice_minutes: z.number().int().min(0).max(43_200).optional(),
  conferencing_provider: z
    .enum(CONFERENCING_PROVIDER_IDS)
    .nullish()
    .describe("Connect to mailbox first."),
  max_bookings: bookingLinkMaxBookingsSchema.optional(),
  expires_at: bookingLinkExpiresAtSchema.optional(),
  idempotency_key: idempotencyKeySchema,
});

export const welcomeStepSchema = z.object({
  object: z.literal("welcome_step"),
  id: z.string(),
  audience_id: z.string().nullable(),
  position: z.number().int(),
  wait_minutes: z.number().int(),
  condition: z.enum(["clicked", "not_clicked"]).nullable(),
  sender_identity_id: z.string().nullable(),
  subject: z.string().nullable(),
  preview_text: z.string().nullable(),
  blocks: z.array(z.lazy(() => newsletterBlockOutputSchema)),
  track_engagement: z.boolean(),
  add_utm_tags: z.boolean(),
  styling_mode: z.enum(NEWSLETTER_STYLING_MODES),
  sent_count: z.number().int(),
  delivered_count: z.number().int(),
  bounced_count: z.number().int(),
  complained_count: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const welcomeSequenceSchema = z.object({
  object: z.literal("welcome_sequence"),
  audience_id: z.string(),
  enabled: z.boolean(),
  paused: z.boolean(),
  pause_reason: z.string().nullable(),
  active_readers: z.number().int(),
  completed_readers: z.number().int(),
  steps: z.array(welcomeStepSchema),
});

export const welcomeSequenceOutputSchema = z.object({ welcome_sequence: welcomeSequenceSchema });
export const welcomeStepOutputSchema = z.object({ welcome_step: welcomeStepSchema });

export const getWelcomeSequenceInputSchema = z.object({
  audience_id: idSchema,
});

export const updateWelcomeSequenceInputSchema = getWelcomeSequenceInputSchema.extend({
  enabled: z
    .boolean()
    .describe(
      "true sends it to new subscribers and resumes it. false stops it; readers mid-sequence get nothing more.",
    ),
  idempotency_key: idempotencyKeySchema,
});

const welcomeStepFieldsInputSchema = {
  subject: noControlString(200, "subject").min(1),
  preview_text: noControlString(240, "preview_text").nullish(),
  blocks: z.array(newsletterBlockInputSchema).min(1).max(200).optional(),
  content_markdown: z.string().max(100_000).optional(),
  wait_minutes: z.number().int().min(0).max(525_600).optional(),
  condition: z.enum(["clicked", "not_clicked"]).nullable().optional(),
  sender_identity_id: idSchema
    .optional()
    .describe("Defaults to the organization's default sender."),
  track_engagement: z.boolean().optional(),
  add_utm_tags: z.boolean().optional(),
  styling_mode: z.enum(NEWSLETTER_STYLING_MODES).optional(),
} as const;

const welcomeBodyInputSchema = {
  blocks: welcomeStepFieldsInputSchema.blocks.meta(NEWSLETTER_BLOCKS_SUMMARY),
  content_markdown: welcomeStepFieldsInputSchema.content_markdown.describe(
    "Markdown that replaces blocks: send it without them. Callout: a ':::callout' line, the text, a ':::' line.",
  ),
} as const;

const WELCOME_CONDITION_DESCRIPTION =
  "clicked: readers who clicked a link in an earlier welcome email; not_clicked: the others; null (default): everyone. A skipped reader's next wait counts from their last email. Turns on track_engagement for earlier steps. A not_clicked step right after a clicked one gets the readers it skipped.";

function hasOneWelcomeBodySource(value: {
  readonly blocks?: readonly unknown[] | undefined;
  readonly content_markdown?: string | undefined;
}): boolean {
  return !(value.blocks !== undefined && value.content_markdown !== undefined);
}

export const createWelcomeStepInputSchema = getWelcomeSequenceInputSchema
  .extend({
    ...welcomeStepFieldsInputSchema,
    ...welcomeBodyInputSchema,
    wait_minutes: welcomeStepFieldsInputSchema.wait_minutes.describe(
      "After the previous email, or after subscribing for the first. 0 sends at once.",
    ),
    condition: welcomeStepFieldsInputSchema.condition.describe(WELCOME_CONDITION_DESCRIPTION),
    idempotency_key: idempotencyKeySchema,
  })
  .refine((value) => Boolean(value.blocks?.length || value.content_markdown?.trim()), {
    message: "Provide blocks or content_markdown.",
  })
  .refine(hasOneWelcomeBodySource, { message: "Provide only one of blocks or content_markdown." });

export const updateWelcomeStepInputSchema = getWelcomeSequenceInputSchema
  .extend({
    step_id: idSchema,
    subject: welcomeStepFieldsInputSchema.subject.optional(),
    preview_text: welcomeStepFieldsInputSchema.preview_text,
    ...welcomeBodyInputSchema,
    wait_minutes: welcomeStepFieldsInputSchema.wait_minutes,
    condition: welcomeStepFieldsInputSchema.condition.describe(WELCOME_CONDITION_DESCRIPTION),
    sender_identity_id: idSchema.optional(),
    track_engagement: welcomeStepFieldsInputSchema.track_engagement,
    add_utm_tags: welcomeStepFieldsInputSchema.add_utm_tags,
    styling_mode: welcomeStepFieldsInputSchema.styling_mode,
    idempotency_key: idempotencyKeySchema,
  })
  .refine(hasOneWelcomeBodySource, { message: "Provide only one of blocks or content_markdown." });

export const deleteWelcomeStepInputSchema = getWelcomeSequenceInputSchema.extend({
  step_id: idSchema,
  idempotency_key: idempotencyKeySchema,
});

const newsletterFlowIdSchema = z
  .string()
  .max(100)
  .regex(/^nwsflow_[A-Za-z0-9_-]*$/);
const newsletterFlowVersionIdSchema = z
  .string()
  .max(100)
  .regex(/^nwsflv_[A-Za-z0-9_-]*$/);
const newsletterFlowRunIdSchema = z
  .string()
  .max(100)
  .regex(/^nwsrun_[A-Za-z0-9_-]*$/);
const newsletterFlowEmailIdSchema = z.string().trim().max(80).regex(/^nws_/);
const newsletterFlowStepIdSchema = z
  .string()
  .regex(/^(stp_[a-zA-Z0-9]{12}|nwswstp_[a-zA-Z0-9]{24})$/);
const newsletterFlowRunStateSchema = z.enum(["waiting", "sending", "finished", "stopped"]);
const newsletterFlowStopReasonSchema = z.enum(["not_eligible", "flow_deleted", "stopped_by_api"]);
const newsletterFlowStatusSchema = z.enum(["on", "off"]);
const newsletterFlowRevisionSchema = z.number().int().positive();
const newsletterFlowEmailTimestampsSchema = z.record(newsletterFlowEmailIdSchema, z.iso.datetime());

const newsletterFlowHrefSchema = z.strictObject({
  match: z.enum(["exact", "prefix"]),
  value: z.string().min(1).max(8192),
});
const newsletterFlowTriggerSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("subscribed"),
    source: signupSourceSchema
      .nullable()
      .optional()
      .describe("Only signups with this source. Omit for all."),
  }),
  z.strictObject({
    kind: z.literal("link_clicked"),
    newsletterId: newsletterFlowEmailIdSchema.nullable(),
    href: newsletterFlowHrefSchema,
  }),
  z.strictObject({ kind: z.literal("api") }),
]);
const newsletterFlowConditionEmailSchema = newsletterFlowStepIdSchema
  .nullable()
  .describe(
    "An email step above the condition, or null for any email of the flow, including emails since removed.",
  );
const newsletterFlowConditionSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("clicked"),
    stepId: newsletterFlowConditionEmailSchema,
    href: newsletterFlowHrefSchema.optional(),
  }),
  z.strictObject({ kind: z.literal("opened"), stepId: newsletterFlowConditionEmailSchema }),
  z.strictObject({
    kind: z.literal("in_segment"),
    segmentId: z
      .string()
      .trim()
      .max(80)
      .regex(/^nwsseg_[A-Za-z0-9_-]+$/),
  }),
  z.strictObject({ kind: z.literal("rule"), rule: segmentRuleSchema }),
]);
const newsletterFlowStepSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("email"),
    newsletterId: newsletterFlowEmailIdSchema,
    next: newsletterFlowStepIdSchema.nullable(),
  }),
  z.strictObject({
    kind: z.literal("wait"),
    minutes: z.number().int().min(1).max(525_600),
    from: z
      .enum(["arrival", "last_email"])
      .optional()
      .describe(
        "arrival (default) counts from when the reader reaches the wait; last_email from their last email of the flow. A time already passed moves on at once.",
      ),
    next: newsletterFlowStepIdSchema.nullable(),
  }),
  z.strictObject({
    kind: z.literal("condition"),
    condition: newsletterFlowConditionSchema,
    yes: newsletterFlowStepIdSchema.nullable(),
    no: newsletterFlowStepIdSchema.nullable(),
    then: newsletterFlowStepIdSchema
      .nullable()
      .optional()
      .describe(
        "Where both paths continue once they run out. Null continues at the then of the next condition out, or finishes the run.",
      ),
  }),
  z.strictObject({
    kind: z.literal("set_field"),
    key: segmentMergeFieldKeySchema.describe("A custom field in the flow's audience."),
    value: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .regex(/^[^\r\n]+$/)
      .refine((value) => !value.includes("\0") && !/[\uD800-\uDFFF]/u.test(value))
      .nullable()
      .describe("Null clears the field."),
    next: newsletterFlowStepIdSchema.nullable(),
  }),
  z.strictObject({ kind: z.literal("exit") }).describe("Ends the run on its path."),
]);

export const newsletterFlowGraphSchema = z.strictObject({
  trigger: newsletterFlowTriggerSchema,
  first: newsletterFlowStepIdSchema.nullable(),
  steps: z
    .record(newsletterFlowStepIdSchema, newsletterFlowStepSchema)
    .describe(
      "Up to 100 steps and 50 emails. Each step is reached from first exactly once via next, yes, no or then: no cycles, and a then step is off its condition's paths. Each email once.",
    ),
});

export const newsletterFlowSchema = z.object({
  id: newsletterFlowIdSchema,
  object: z.literal("newsletter_flow"),
  audience_id: idSchema,
  name: z.string(),
  status: newsletterFlowStatusSchema,
  current_version_id: newsletterFlowVersionIdSchema.nullable(),
  paused_at: z.string().nullable(),
  pause_reason: z.string().nullable(),
  created_at: z.string(),
});
export const newsletterFlowVersionSchema = z.object({
  id: newsletterFlowVersionIdSchema,
  number: z.number().int().positive(),
  graph: newsletterFlowGraphSchema,
  revision: newsletterFlowRevisionSchema,
  published_at: z.string().nullable(),
  updated_at: z.string(),
});
export const newsletterFlowDetailSchema = newsletterFlowSchema.extend({
  current: newsletterFlowVersionSchema.nullable(),
  draft: newsletterFlowVersionSchema.nullable(),
  email_updated_at: newsletterFlowEmailTimestampsSchema,
});
export const newsletterFlowEmailSchema = z.object({
  newsletter_id: newsletterFlowEmailIdSchema,
  updated_at: z.string(),
});
export const newsletterFlowRunSchema = z.object({
  id: newsletterFlowRunIdSchema,
  version_id: newsletterFlowVersionIdSchema,
  subscriber_id: idSchema,
  email_address: z.string().nullable(),
  step_id: newsletterFlowStepIdSchema.nullable(),
  state: newsletterFlowRunStateSchema,
  due_at: z.string(),
  started_at: z.string(),
  finished_at: z.string().nullable(),
  stop_reason: newsletterFlowStopReasonSchema.nullable(),
});
export const newsletterFlowStartResultSchema = z.object({
  subscriber_id: idSchema,
  status: z.enum(["started", "already_ran", "not_eligible", "not_found", "refused_by_key"]),
});
export const newsletterFlowStatsSchema = z.object({
  version_id: newsletterFlowVersionIdSchema,
  events: z.array(
    z.object({
      step_id: newsletterFlowStepIdSchema.nullable(),
      kind: z.enum(["entered", "sent", "skipped", "yes", "no", "finished", "stopped"]),
      count: z.number().int().nonnegative(),
    }),
  ),
  active: z.array(
    z.object({
      version_id: newsletterFlowVersionIdSchema,
      step_id: newsletterFlowStepIdSchema.nullable(),
      count: z.number().int().nonnegative(),
    }),
  ),
});
export const newsletterFlowListOutputSchema = z.object({ data: z.array(newsletterFlowSchema) });
export const newsletterFlowRunListOutputSchema = z.object({
  data: z.array(newsletterFlowRunSchema),
});
export const startNewsletterFlowRunsOutputSchema = z.object({
  data: z.array(newsletterFlowStartResultSchema),
});
export const publishNewsletterFlowOutputSchema = z.object({
  version: newsletterFlowVersionSchema,
  moved_runs: z.number().int().nonnegative(),
});

export const listNewsletterFlowsInputSchema = z.strictObject({ audience_id: idSchema.optional() });
export const newsletterFlowByIdInputSchema = z.strictObject({ id: newsletterFlowIdSchema });
export const newsletterFlowMutationInputSchema = newsletterFlowByIdInputSchema.extend({
  idempotency_key: idempotencyKeySchema,
});
const newsletterFlowNameSchema = z.string().trim().min(1).max(200);
export const createNewsletterFlowInputSchema = z.strictObject({
  audience_id: idSchema,
  name: newsletterFlowNameSchema,
  template: z.enum(["empty", "welcome_series", "lead_magnet"]).optional(),
  idempotency_key: idempotencyKeySchema,
});
export const updateNewsletterFlowInputSchema = newsletterFlowMutationInputSchema.extend({
  name: newsletterFlowNameSchema.optional(),
  status: newsletterFlowStatusSchema.optional(),
});
export const saveNewsletterFlowDraftInputSchema = newsletterFlowMutationInputSchema.extend({
  revision: newsletterFlowRevisionSchema,
  graph: newsletterFlowGraphSchema,
});
export const publishNewsletterFlowInputSchema = newsletterFlowMutationInputSchema.extend({
  revision: newsletterFlowRevisionSchema,
  email_updated_at: newsletterFlowEmailTimestampsSchema.optional(),
  move_runs: z.boolean().optional(),
});
const newsletterFlowEmailFields = {
  subject: z.string().min(1).max(200).optional(),
  preview_text: z.string().max(240).nullish(),
  blocks: welcomeStepFieldsInputSchema.blocks,
  content_markdown: welcomeStepFieldsInputSchema.content_markdown,
  sender_identity_id: z.string().trim().min(1).max(80).optional(),
  track_engagement: welcomeStepFieldsInputSchema.track_engagement,
  add_utm_tags: welcomeStepFieldsInputSchema.add_utm_tags,
  styling_mode: welcomeStepFieldsInputSchema.styling_mode,
} as const;
export const createNewsletterFlowEmailInputSchema = newsletterFlowMutationInputSchema
  .extend({ ...newsletterFlowEmailFields, ...welcomeBodyInputSchema })
  .refine(hasOneWelcomeBodySource, { message: "Provide only one of blocks or content_markdown." });
export const updateNewsletterFlowEmailInputSchema = newsletterFlowMutationInputSchema
  .extend({
    newsletter_id: newsletterFlowEmailIdSchema,
    ...newsletterFlowEmailFields,
    ...welcomeBodyInputSchema,
  })
  .refine(hasOneWelcomeBodySource, { message: "Provide only one of blocks or content_markdown." });
export const getNewsletterFlowStatsInputSchema = newsletterFlowByIdInputSchema.extend({
  version_id: newsletterFlowVersionIdSchema.optional(),
});
export const listNewsletterFlowRunsInputSchema = newsletterFlowByIdInputSchema.extend({
  state: newsletterFlowRunStateSchema.optional(),
  subscriber_id: idSchema.optional(),
  limit: z.number().int().min(1).max(100).optional(),
});
export const startNewsletterFlowRunsInputSchema = newsletterFlowMutationInputSchema.extend({
  subscriber_ids: z.array(idSchema).min(1).max(100),
});
export const stopNewsletterFlowRunInputSchema = newsletterFlowByIdInputSchema.extend({
  run_id: newsletterFlowRunIdSchema,
});

export const listBookingsInputSchema = paginationInputSchema.extend({
  booking_page_id: z
    .string()
    .regex(/^bkp_[0-9a-z]+$/)
    .optional(),
  status: z.enum(["confirmed", "cancelled"]).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
});

export const bookingsOutputSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      booking_page_id: z.string(),
      mailbox_address: z.email(),
      status: z.enum(["confirmed", "cancelled"]),
      starts_at: z.iso.datetime(),
      ends_at: z.iso.datetime(),
      booker: z.object({ name: z.string(), address: z.email() }),
      booker_time_zone: z.string().nullable(),
      metadata: z.record(z.string(), z.string()).default({}),
      answers: z.array(bookingAnswerSchema).nullable(),
      created_at: z.iso.datetime(),
      updated_at: z.iso.datetime(),
    }),
  ),
  pagination: paginationSchema,
});

export const uploadDomainLogoInputSchema = z.object({
  id: z.string().uuid(),
  content_type: z.enum(["image/png", "image/jpeg"]),
  data_base64: z.base64().min(4).max(1_398_104),
});
export const domainLogoOutputSchema = z.object({ url: z.url() });

const fileItemIdSchema = z
  .string()
  .regex(/^dri_[0-9A-Za-z]{10,40}$/, "File ID must be a dri_ ID.")
  .describe("A Team item ID (dri_ prefix).");
const fileNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Item name. A slash, a control character, . and .. are refused.");
const fileParentSchema = fileItemIdSchema
  .nullable()
  .optional()
  .describe("A Team folder ID. Null or omitted means the Team root.");

export const fileItemSchema = z.object({
  object: z.literal("file_item"),
  id: z.string(),
  kind: z.enum(["file", "folder"]),
  name: z.string(),
  parent_id: z.string().nullable(),
  status: z.enum(["pending", "ready", "trashed"]),
  size_bytes: z.number(),
  content_type: z.string().nullable(),
  child_count: z.number().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  trashed_at: z.string().nullable(),
  updated_by: z.object({ user_id: z.string(), name: z.string() }).nullable(),
});

export const fileOutputSchema = z.object({ file: fileItemSchema });
export const filesOutputSchema = z.object({
  data: z.array(fileItemSchema),
  pagination: paginationSchema,
});
export const fileDownloadOutputSchema = z.object({
  download: z.object({
    object: z.literal("file_download"),
    url: z.string().describe("Downloads the file for 5 minutes. Fetch it without the API key."),
    expires_at: z.string(),
  }),
});

export const listFilesInputSchema = paginationInputSchema
  .extend({
    folder_id: fileItemIdSchema.optional().describe("A Team folder ID. Omit it for the Team root."),
  })
  .strict();
export const fileByIdInputSchema = z.object({ id: fileItemIdSchema }).strict();
export const createFileFolderInputSchema = z
  .object({
    name: fileNameSchema,
    parent_id: fileParentSchema,
    idempotency_key: idempotencyKeySchema,
  })
  .strict();
export const updateFileInputSchema = z
  .object({
    id: fileItemIdSchema,
    name: fileNameSchema.optional(),
    parent_id: fileItemIdSchema
      .nullable()
      .optional()
      .describe("The Team folder to move the item into. Null moves it to the Team root."),
    idempotency_key: idempotencyKeySchema,
  })
  .strict()
  .refine((value) => value.name !== undefined || value.parent_id !== undefined, {
    message: "Send name, parent_id, or both.",
  });
export const trashFileInputSchema = fileByIdInputSchema
  .extend({ idempotency_key: idempotencyKeySchema })
  .strict();

// The whole tool call must fit the HTTP transport's 4 MiB request body and the stdio transport's
// 10 MiB line buffer. Base64 adds a third, so 2 MiB of content leaves room for the JSON around it.
export const MCP_FILE_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;

const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

// Standard padded base64 that decodes and encodes back to the same text, so no byte is dropped.
export function isStrictBase64(value: string): boolean {
  return BASE64_PATTERN.test(value) && Buffer.from(value, "base64").toString("base64") === value;
}

// The byte count that strict base64 decodes to.
function base64ByteLength(value: string): number {
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  return (value.length / 4) * 3 - padding;
}

export const uploadFileInputSchema = z
  .object({
    name: fileNameSchema,
    content_base64: z
      .string()
      .max(Math.ceil(MCP_FILE_UPLOAD_MAX_BYTES / 3) * 4, "The file is larger than 2 MB.")
      .refine(isStrictBase64, "content_base64 must be complete, padded standard base64.")
      .refine(
        (value) => base64ByteLength(value) <= MCP_FILE_UPLOAD_MAX_BYTES,
        "The file is larger than 2 MB.",
      )
      .describe("The file's bytes, standard base64 with padding. At most 2 MB of content."),
    content_type: z
      .string()
      .max(255)
      .optional()
      .describe("The file's media type. Defaults to application/octet-stream."),
    parent_id: fileParentSchema,
  })
  .strict();
