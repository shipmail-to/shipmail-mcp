import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { describe, expect, test } from "bun:test";
import { ShipmailClient } from "shipmail";
import { API_KEY_SCOPES } from "shipmail/api-key-scopes";
import { z } from "zod/v4";

import { MCP_CAPABILITIES, MCP_PERMISSION_GROUPS, MCP_TOOL_NAMES } from "../capabilities.js";
import {
  addSubscribersBatchInputSchema,
  audienceFeedSchema,
  audienceSchema,
  automationTestSchema,
  createCustomerInputSchema,
  createEventQueueInputSchema,
  createFileFolderInputSchema,
  createMailboxAliasInputSchema,
  createMailboxForwardingInputSchema,
  createNewsletterDomainInputSchema,
  createNewsletterFlowEmailInputSchema,
  createNewsletterFlowInputSchema,
  createNewsletterInputSchema,
  createNewsletterSenderIdentityInputSchema,
  createSmtpCredentialInputSchema,
  createTemplateInputSchema,
  createTransactionalDomainInputSchema,
  createTransactionalSenderInputSchema,
  createWebhookInputSchema,
  customerSchema,
  deliveryStatusSchema,
  docsSearchResultSchema,
  emailCopySchema,
  eventQueueSchema,
  fileItemSchema,
  inboxDraftSchema,
  inboxFullMessageSchema,
  inboxMessageSchema,
  inboxMessagesSchema,
  inboxReplyDraftListSchema,
  inboxReplyDraftSchema,
  inboxThreadAttentionResultSchema,
  inboxThreadSchema,
  inboxThreadsSchema,
  inboxThreadSummarySchema,
  invitationSchema,
  inviteMemberInputSchema,
  mailboxAliasSchema,
  mailboxForwardingSchema,
  memberMailboxAccessSchema,
  memberSchema,
  messageAnalyticsSchema,
  messageSchema,
  newsletterDomainSchema,
  newsletterFlowDetailSchema,
  newsletterFlowEmailSchema,
  newsletterFlowGraphSchema,
  newsletterFlowRunSchema,
  newsletterFlowSchema,
  newsletterFlowStartResultSchema,
  newsletterFlowStatsSchema,
  newsletterFlowVersionSchema,
  newsletterPreviewSchema,
  newsletterRecipientSchema,
  newsletterSenderIdentitySchema,
  organizationAccessSchema,
  organizationAiSettingsSchema,
  organizationSchema,
  previewTemplateInputSchema,
  publishNewsletterFlowInputSchema,
  publishNewsletterFlowOutputSchema,
  removeSuppressionsBatchInputSchema,
  renderedTemplateSchema,
  replyScanCandidateSchema,
  saveNewsletterFlowDraftInputSchema,
  sendInboxReplyDraftInputSchema,
  sendMessageInputSchema,
  smtpCredentialSchema,
  startNewsletterFlowRunsInputSchema,
  startNewsletterFlowRunsOutputSchema,
  subscriberResultSchema,
  subscriberSchema,
  suppressionRemovalResultSchema,
  suppressionRemovalSchema,
  suppressionSchema,
  templateSchema,
  templateVersionSchema,
  testAutomationInputSchema,
  threadSchema,
  transactionalDnsRecordSchema,
  transactionalDomainSchema,
  transactionalSenderSchema,
  unsubscribeSubscriberInputSchema,
  updateAudienceFeedInputSchema,
  updateAudienceInputSchema,
  updateCustomerInputSchema,
  updateInboxReplyDraftInputSchema,
  updateNewsletterFlowEmailInputSchema,
  updateNewsletterFlowInputSchema,
  updateNewsletterInputSchema,
  updateNewsletterSenderIdentityInputSchema,
  updateOrganizationAiSettingsInputSchema,
  updateOrganizationInputSchema,
  updateTemplateInputSchema,
  updateTransactionalSenderInputSchema,
  updateWebhookInputSchema,
  upsertCustomerInputSchema,
  webhookSchema,
} from "../schemas.js";
import { registerTools } from "../tools.js";

const OPENAPI_PATH = fileURLToPath(new URL("../../fixtures/openapi.json", import.meta.url));

const INTENTIONALLY_EXCLUDED: Readonly<Record<string, string>> = {
  getCapabilities:
    "Capability discovery describes the MCP catalog and cannot itself be an MCP business tool.",
  registerDomain:
    "Domain registration charges a saved payment method and requires explicit pricing, contact, and legal confirmation.",
  readMailboxInboxAttachmentText:
    "shipmail_read_mailbox_inbox_attachment reads PDF and Office text through this endpoint and uses downloadMailboxInboxAttachment for the original file.",
  stageMailboxAttachment:
    "Raw binary staging is exposed through SDKs and host components; JSON MCP calls consume only the resulting staged ID.",
  consumeStagedAttachmentUpload:
    "The MCP Apps component uploads raw bytes directly through the prepared single-use URL.",
  consumeNewsletterAssetUpload:
    "The MCP Apps component completes the direct newsletter media upload through the prepared single-use URL.",
  createMailboxImportUpload:
    "Import staging returns a presigned URL that requires a raw binary upload outside a JSON MCP tool call.",
  completeMailboxImportUpload:
    "Import completion belongs to the raw multipart upload flow outside a JSON MCP tool call.",
  abortMailboxImportUpload:
    "Import upload cleanup belongs to the raw multipart upload flow outside a JSON MCP tool call.",
  signFileUploadPart:
    "shipmail_upload_file signs, sends and completes the parts itself; a part's bytes cannot travel in a JSON MCP tool call.",
  completeFileUpload: "shipmail_upload_file completes the upload it started.",
  cancelFileUpload: "shipmail_upload_file cancels an upload that fails.",
  listOrganizations:
    "shipmail_status lists the organizations of a connection with several, which the MCP server already knows from its grants.",
  setMemberManageOnly:
    "Switching a person to Manage only revokes their credentials, MCP connections included, so a person makes the change outside an MCP tool call.",
};

const operationSchema = z
  .object({
    operationId: z.string().optional(),
    "x-scope": z.string().optional(),
    "x-alternative-scopes": z.array(z.string()).optional(),
    "x-conditional-scopes": z.record(z.string(), z.array(z.string())).optional(),
  })
  .passthrough();
const openApiSchema = z.object({
  components: z.object({
    schemas: z.record(
      z.string(),
      z
        .object({
          properties: z.record(z.string(), z.unknown()).optional(),
        })
        .passthrough(),
    ),
  }),
  paths: z.record(
    z.string(),
    z.record(z.string(), z.union([operationSchema, z.array(z.unknown())])),
  ),
});

const OPENAPI_SCHEMA_COVERAGE = [
  {
    componentName: "DocsSearchResult",
    mcpKeys: docsSearchResultSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "UnsubscribeSubscriberRequest",
    mcpKeys: unsubscribeSubscriberInputSchema.keyof().options,
    mcpOnlyKeys: ["audience_id", "subscriber_id", "idempotency_key"],
  },
  {
    componentName: "AutomationTest",
    mcpKeys: automationTestSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "TestAutomationRequest",
    mcpKeys: testAutomationInputSchema.keyof().options,
    mcpOnlyKeys: ["id"],
  },
  {
    componentName: "DeliveryStatus",
    mcpKeys: deliveryStatusSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "OrganizationAccess",
    mcpKeys: organizationAccessSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  { componentName: "Organization", mcpKeys: organizationSchema.keyof().options, mcpOnlyKeys: [] },
  {
    componentName: "UpdateOrganizationRequest",
    mcpKeys: updateOrganizationInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "OrganizationAiSettings",
    mcpKeys: organizationAiSettingsSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "UpdateOrganizationAiSettingsRequest",
    mcpKeys: updateOrganizationAiSettingsInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "Member",
    mcpKeys: memberSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "Invitation",
    mcpKeys: invitationSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "CreateMemberInvitationRequest",
    mcpKeys: inviteMemberInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  { componentName: "Audience", mcpKeys: audienceSchema.keyof().options, mcpOnlyKeys: [] },
  {
    componentName: "UpdateAudienceRequest",
    mcpKeys: updateAudienceInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  { componentName: "EmailCopy", mcpKeys: emailCopySchema.keyof().options, mcpOnlyKeys: [] },
  {
    componentName: "AudienceFeed",
    mcpKeys: audienceFeedSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "UpdateAudienceFeedRequest",
    mcpKeys: updateAudienceFeedInputSchema.keyof().options,
    mcpOnlyKeys: ["audience_id", "idempotency_key"],
  },
  {
    componentName: "CreateNewsletterRequest",
    mcpKeys: createNewsletterInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "CreateMailboxAliasRequest",
    mcpKeys: createMailboxAliasInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  {
    componentName: "MailboxAlias",
    mcpKeys: mailboxAliasSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "CreateMailboxForwardingRequest",
    mcpKeys: createMailboxForwardingInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  {
    componentName: "MailboxForwarding",
    mcpKeys: mailboxForwardingSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "NewsletterDomain",
    mcpKeys: newsletterDomainSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "CreateNewsletterDomainRequest",
    mcpKeys: createNewsletterDomainInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "NewsletterSenderIdentity",
    mcpKeys: newsletterSenderIdentitySchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "NewsletterPreview",
    mcpKeys: newsletterPreviewSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "NewsletterRecipient",
    mcpKeys: newsletterRecipientSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "Subscriber",
    mcpKeys: subscriberSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "AddSubscribersBatchRequest",
    mcpKeys: addSubscribersBatchInputSchema.keyof().options,
    mcpOnlyKeys: ["audience_id", "idempotency_key"],
  },
  {
    componentName: "SubscriberResult",
    mcpKeys: subscriberResultSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "Suppression",
    mcpKeys: suppressionSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "SuppressionRemoval",
    mcpKeys: suppressionRemovalSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "SuppressionRemovalResult",
    mcpKeys: suppressionRemovalResultSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "RemoveSuppressionsBatchRequest",
    mcpKeys: removeSuppressionsBatchInputSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "CreateNewsletterSenderIdentityRequest",
    mcpKeys: createNewsletterSenderIdentityInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "UpdateNewsletterSenderIdentityRequest",
    mcpKeys: updateNewsletterSenderIdentityInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  {
    componentName: "UpdateNewsletterRequest",
    mcpKeys: updateNewsletterInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  // Every object that names a conversation, so `conversation_id` cannot be
  // added on one side of the contract and forgotten on the other.
  {
    componentName: "NewsletterFlow",
    mcpKeys: newsletterFlowSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "NewsletterFlowDetail",
    mcpKeys: newsletterFlowDetailSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "NewsletterFlowGraph",
    mcpKeys: newsletterFlowGraphSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "NewsletterFlowVersion",
    mcpKeys: newsletterFlowVersionSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "NewsletterFlowEmail",
    mcpKeys: newsletterFlowEmailSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "NewsletterFlowRun",
    mcpKeys: newsletterFlowRunSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "NewsletterFlowStats",
    mcpKeys: newsletterFlowStatsSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "NewsletterFlowStartResult",
    mcpKeys: newsletterFlowStartResultSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "PublishNewsletterFlowResponse",
    mcpKeys: publishNewsletterFlowOutputSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "StartNewsletterFlowRunsResponse",
    mcpKeys: startNewsletterFlowRunsOutputSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "CreateNewsletterFlowRequest",
    mcpKeys: createNewsletterFlowInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "UpdateNewsletterFlowRequest",
    mcpKeys: updateNewsletterFlowInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  {
    componentName: "SaveNewsletterFlowDraftRequest",
    mcpKeys: saveNewsletterFlowDraftInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  {
    componentName: "PublishNewsletterFlowRequest",
    mcpKeys: publishNewsletterFlowInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  {
    componentName: "SaveNewsletterFlowEmailRequest",
    mcpKeys: createNewsletterFlowEmailInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  {
    componentName: "SaveNewsletterFlowEmailRequest",
    mcpKeys: updateNewsletterFlowEmailInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "newsletter_id", "idempotency_key"],
  },
  {
    componentName: "StartNewsletterFlowRunsRequest",
    mcpKeys: startNewsletterFlowRunsInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  { componentName: "Message", mcpKeys: messageSchema.keyof().options, mcpOnlyKeys: [] },
  {
    componentName: "MessageAnalytics",
    mcpKeys: messageAnalyticsSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  { componentName: "Thread", mcpKeys: threadSchema.keyof().options, mcpOnlyKeys: [] },
  { componentName: "InboxMessage", mcpKeys: inboxMessageSchema.keyof().options, mcpOnlyKeys: [] },
  { componentName: "InboxMessages", mcpKeys: inboxMessagesSchema.keyof().options, mcpOnlyKeys: [] },
  { componentName: "InboxThreads", mcpKeys: inboxThreadsSchema.keyof().options, mcpOnlyKeys: [] },
  {
    componentName: "InboxFullMessage",
    mcpKeys: inboxFullMessageSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "InboxThreadSummary",
    mcpKeys: inboxThreadSummarySchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "InboxThreadAttentionResult",
    mcpKeys: inboxThreadAttentionResultSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "InboxDraft",
    mcpKeys: inboxDraftSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "InboxReplyDraft",
    mcpKeys: inboxReplyDraftSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "InboxReplyDraftList",
    mcpKeys: inboxReplyDraftListSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "UpdateInboxReplyDraftRequest",
    mcpKeys: updateInboxReplyDraftInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "thread_id", "draft_id", "idempotency_key"],
  },
  {
    componentName: "SendInboxReplyDraftRequest",
    mcpKeys: sendInboxReplyDraftInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "thread_id", "draft_id", "idempotency_key"],
  },
  { componentName: "InboxThread", mcpKeys: inboxThreadSchema.keyof().options, mcpOnlyKeys: [] },
  { componentName: "Webhook", mcpKeys: webhookSchema.keyof().options, mcpOnlyKeys: [] },
  {
    componentName: "CreateWebhookRequest",
    mcpKeys: createWebhookInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "UpdateWebhookRequest",
    mcpKeys: updateWebhookInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  { componentName: "EventQueue", mcpKeys: eventQueueSchema.keyof().options, mcpOnlyKeys: [] },
  {
    componentName: "CreateEventQueueRequest",
    mcpKeys: createEventQueueInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  { componentName: "Template", mcpKeys: templateSchema.keyof().options, mcpOnlyKeys: [] },
  {
    componentName: "TemplateVersion",
    mcpKeys: templateVersionSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "RenderedTemplate",
    mcpKeys: renderedTemplateSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "CreateTemplateRequest",
    mcpKeys: createTemplateInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "UpdateTemplateRequest",
    mcpKeys: updateTemplateInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  {
    componentName: "RenderTemplateRequest",
    mcpKeys: previewTemplateInputSchema.keyof().options,
    mcpOnlyKeys: ["id"],
  },
  {
    componentName: "SendMessageTemplate",
    mcpKeys: sendMessageInputSchema.shape.template.unwrap().keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "SmtpCredential",
    mcpKeys: smtpCredentialSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "CreateSmtpCredentialRequest",
    mcpKeys: createSmtpCredentialInputSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "TransactionalDomain",
    mcpKeys: transactionalDomainSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "TransactionalDnsRecord",
    mcpKeys: transactionalDnsRecordSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "CreateTransactionalDomainRequest",
    mcpKeys: createTransactionalDomainInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "TransactionalSender",
    mcpKeys: transactionalSenderSchema.keyof().options,
    mcpOnlyKeys: [],
  },
  {
    componentName: "CreateTransactionalSenderRequest",
    mcpKeys: createTransactionalSenderInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "UpdateTransactionalSenderRequest",
    mcpKeys: updateTransactionalSenderInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  { componentName: "Customer", mcpKeys: customerSchema.keyof().options, mcpOnlyKeys: [] },
  {
    componentName: "CreateCustomerRequest",
    mcpKeys: createCustomerInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "UpdateCustomerRequest",
    mcpKeys: updateCustomerInputSchema.keyof().options,
    mcpOnlyKeys: ["id", "idempotency_key"],
  },
  {
    componentName: "UpsertCustomerRequest",
    mcpKeys: upsertCustomerInputSchema.keyof().options,
    mcpOnlyKeys: ["source", "external_id", "idempotency_key"],
  },
  { componentName: "FileItem", mcpKeys: fileItemSchema.keyof().options, mcpOnlyKeys: [] },
  {
    componentName: "CreateFileFolderRequest",
    mcpKeys: createFileFolderInputSchema.keyof().options,
    mcpOnlyKeys: ["idempotency_key"],
  },
  {
    componentName: "ReplyScanCandidate",
    mcpKeys: replyScanCandidateSchema.keyof().options,
    mcpOnlyKeys: [],
  },
] as const;

const memberOpenApiSchema = z.object({
  required: z.array(z.string()),
  properties: z.object({
    role: z.object({ enum: z.array(z.string()) }),
    mailbox_access: z.object({
      required: z.array(z.string()),
      properties: z.object({
        scope: z.object({ enum: z.array(z.string()) }),
        mailbox_ids: z.object({ type: z.literal("array") }),
      }),
    }),
  }),
});

function readOpenApiDocument(): z.infer<typeof openApiSchema> {
  const raw: unknown = JSON.parse(readFileSync(OPENAPI_PATH, "utf8"));
  return openApiSchema.parse(raw);
}

function readOpenApiOperations(): ReadonlyMap<string, string | undefined> {
  const doc = readOpenApiDocument();
  const operations = new Map<string, string | undefined>();
  for (const pathItem of Object.values(doc.paths)) {
    for (const candidate of Object.values(pathItem)) {
      if (Array.isArray(candidate) || candidate.operationId === undefined) continue;
      operations.set(candidate.operationId, candidate["x-scope"]);
    }
  }
  return operations;
}

function recordKeys(record: Readonly<Record<string, unknown>>): string[] {
  const keys: string[] = [];
  for (const key in record) {
    if (Object.hasOwn(record, key)) keys.push(key);
  }
  return keys;
}

function getRegisteredToolNames(): readonly string[] {
  const client = new ShipmailClient({
    apiKey: "sm_test",
    baseUrl: "https://shipmail.to/api/v1",
    maxRetries: 0,
  });
  const server = new McpServer({ name: "test", version: "0.0.0" });
  return registerTools(server, client, new Set(MCP_TOOL_NAMES)).knownTools;
}

describe("OpenAPI, capability registry, and MCP registration", () => {
  test("covered MCP schemas match their OpenAPI component properties", () => {
    const schemas = readOpenApiDocument().components.schemas;
    for (const coverage of OPENAPI_SCHEMA_COVERAGE) {
      const component = schemas[coverage.componentName];
      expect(component).toBeDefined();
      expect(component?.properties).toBeDefined();
      if (component?.properties === undefined) continue;
      const mcpOnlyKeys = new Set<string>(coverage.mcpOnlyKeys);
      const mcpKeys: string[] = coverage.mcpKeys.filter((key) => !mcpOnlyKeys.has(key)).sort();
      expect(mcpKeys).toEqual(recordKeys(component.properties).sort());
    }
  });

  test("newsletter flow step variants match OpenAPI", () => {
    const schema = z.object({
      oneOf: z.array(
        z.object({
          properties: z.looseObject({ kind: z.object({ const: z.string() }) }),
          required: z.array(z.string()),
        }),
      ),
    });
    const steps = schema.parse(readOpenApiDocument().components.schemas.NewsletterFlowStep);
    const variants = newsletterFlowGraphSchema.shape.steps.valueType.options;
    expect(steps.oneOf.map(({ properties }) => properties.kind.const).sort()).toEqual(
      variants.map((variant) => variant.shape.kind.value).sort(),
    );
    for (const variant of variants) {
      const match = steps.oneOf.find(
        ({ properties }) => properties.kind.const === variant.shape.kind.value,
      );
      expect(match).toBeDefined();
      if (!match) continue;
      expect(recordKeys(match.properties).sort()).toEqual(variant.keyof().options.sort());
      if (variant.shape.kind.value === "set_field")
        expect(match.required).toEqual(["kind", "key", "value", "next"]);
    }
  });

  test("member roles and mailbox access match OpenAPI", () => {
    const member = memberOpenApiSchema.parse(readOpenApiDocument().components.schemas.Member);
    expect(member.properties.role.enum).toEqual(memberSchema.shape.role.options);
    expect(member.required).toContain("mailbox_access");
    expect(member.properties.mailbox_access.required.sort()).toEqual(
      memberMailboxAccessSchema.keyof().options.sort(),
    );
    expect(member.properties.mailbox_access.properties.scope.enum).toEqual(
      memberMailboxAccessSchema.shape.scope.options,
    );
  });

  test("every OpenAPI operation is registered or explicitly excluded", () => {
    const operations = readOpenApiOperations();
    const operationIds = new Set(MCP_CAPABILITIES.map((capability) => capability.operationId));
    const undocumented: string[] = [];
    for (const operationId of operations.keys()) {
      if (!operationIds.has(operationId) && INTENTIONALLY_EXCLUDED[operationId] === undefined) {
        undocumented.push(operationId);
      }
    }
    expect(undocumented).toEqual([]);
  });

  test("every registered MCP tool has exactly one capability entry", () => {
    const registered = getRegisteredToolNames();
    expect(new Set(registered).size).toBe(registered.length);
    expect(new Set(MCP_TOOL_NAMES).size).toBe(MCP_TOOL_NAMES.length);
    expect([...registered].sort()).toEqual([...MCP_TOOL_NAMES].sort());
  });

  test("every registry scope matches OpenAPI and the public scope catalog", () => {
    const operations = readOpenApiOperations();
    const knownScopes = new Set<string>(API_KEY_SCOPES);
    for (const capability of MCP_CAPABILITIES) {
      if (capability.requiredScope === "public") {
        // No scope to grant: either an unauthenticated route or one any credential may call.
        expect([undefined, "authenticated"]).toContain(operations.get(capability.operationId));
      } else {
        expect(knownScopes.has(capability.requiredScope)).toBe(true);
        expect(operations.get(capability.operationId)).toBe(capability.requiredScope);
      }
    }
  });

  test("newsletter draft scope alternatives match OpenAPI", () => {
    const { paths } = readOpenApiDocument();
    const draftOperations = new Set<string>();
    for (const item of Object.values(paths)) {
      for (const operation of Object.values(item)) {
        if (Array.isArray(operation) || !operation.operationId) continue;
        if (operation["x-alternative-scopes"]?.includes("newsletters:draft")) {
          draftOperations.add(operation.operationId);
        }
      }
    }
    expect(draftOperations.size).toBe(8);
    for (const capability of MCP_CAPABILITIES) {
      expect(capability.alternativeScopes.includes("newsletters:draft")).toBe(
        draftOperations.has(capability.operationId),
      );
    }
  });

  test("reply tools document the conditional archive scope", () => {
    const { paths } = readOpenApiDocument();
    const replyPaths = [
      "/messages/{id}/reply",
      "/threads/{id}/reply",
      "/mailboxes/{id}/inbox/messages/{message_id}/reply",
      "/mailboxes/{id}/inbox/threads/{thread_id}/reply",
      "/mailboxes/{id}/inbox/threads/{thread_id}/drafts/{draft_id}/send",
    ];
    for (const route of replyPaths) {
      const operation = operationSchema.parse(paths[route]?.post);
      expect(operation["x-conditional-scopes"]?.["archive"]).toEqual(["messages:write"]);
      expect(
        MCP_CAPABILITIES.some((capability) => capability.operationId === operation.operationId),
      ).toBe(true);
    }
  });

  test("every permission group contains the scope required by its tools", () => {
    const groups = new Map(MCP_PERMISSION_GROUPS.map((group) => [group.name, group]));
    for (const capability of MCP_CAPABILITIES) {
      if (capability.requiredScope === "public") continue;
      if (capability.requiredScope === "*") {
        throw new Error(`${capability.toolName} must declare a granular required scope`);
      }
      const groupScopes: readonly string[] | undefined = groups.get(
        capability.permissionGroup,
      )?.scopes;
      expect(groupScopes).toContain(capability.requiredScope);
    }
  });

  test("registered annotations come from the capability registry", async () => {
    const shipmail = new ShipmailClient({
      apiKey: "sm_test",
      baseUrl: "https://shipmail.to/api/v1",
      maxRetries: 0,
    });
    const server = new McpServer({ name: "test", version: "0.0.0" });
    registerTools(server, shipmail, new Set(MCP_TOOL_NAMES));
    const client = new Client({ name: "test-client", version: "0.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);
    try {
      const registered = new Map(
        (await client.listTools()).tools.map((tool) => [tool.name, tool.annotations]),
      );
      for (const capability of MCP_CAPABILITIES) {
        expect(registered.get(capability.toolName)).toMatchObject(capability.annotations);
      }
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });

  test("every consequential capability declares idempotency and audit behavior", () => {
    for (const capability of MCP_CAPABILITIES) {
      if (capability.effect === "read") {
        expect(capability.auditAction).toBeNull();
        continue;
      }
      expect(capability.idempotency).not.toBe("none");
      expect(capability.auditAction).toBeString();
    }
  });

  test("explicit exclusions still exist in OpenAPI", () => {
    const operations = readOpenApiOperations();
    for (const operationId of Object.keys(INTENTIONALLY_EXCLUDED)) {
      expect(operations.has(operationId)).toBe(true);
    }
  });
});

test("the invite member tool's refusal codes match the public 422 examples", () => {
  const codes = ["invite_no_mailbox"];
  const contract = z
    .object({
      paths: z.object({
        "/members/invitations": z.object({
          post: z.object({
            responses: z.object({
              "422": z.object({
                content: z.object({
                  "application/json": z.object({
                    examples: z.record(
                      z.string(),
                      z.object({
                        value: z.object({
                          error: z.object({
                            type: z.literal("validation_error"),
                            code: z.string(),
                          }),
                        }),
                      }),
                    ),
                  }),
                }),
              }),
            }),
          }),
        }),
      }),
      components: z.object({
        schemas: z.object({
          Error: z.object({
            properties: z.object({
              error: z.object({
                properties: z.object({ code: z.object({ enum: z.array(z.string()) }) }),
              }),
            }),
          }),
        }),
      }),
    })
    .parse(JSON.parse(readFileSync(OPENAPI_PATH, "utf8")));
  const examples =
    contract.paths["/members/invitations"].post.responses["422"].content["application/json"]
      .examples;
  for (const code of codes) {
    expect(examples[code]?.value.error.code).toBe(code);
    expect(contract.components.schemas.Error.properties.error.properties.code.enum).toContain(code);
  }
});

describe("the scheduled message contract", () => {
  const scheduledContractSchema = z.object({
    paths: z.object({
      "/scheduled-messages/{id}": z.object({
        delete: z.object({ responses: z.record(z.string(), z.unknown()) }),
      }),
    }),
    components: z.object({
      schemas: z.object({
        ScheduledMessage: z.object({
          required: z.array(z.string()),
          properties: z.object({ status: z.object({ enum: z.array(z.string()) }) }),
        }),
      }),
    }),
  });
  const doc = scheduledContractSchema.parse(JSON.parse(readFileSync(OPENAPI_PATH, "utf8")));

  test("status is optional, as in the SDK and the MCP schema", () => {
    const scheduled = doc.components.schemas.ScheduledMessage;
    expect(scheduled.properties.status.enum).toEqual(["scheduled", "settling", "cancelled"]);
    expect(scheduled.required).toContain("cancel_if_replied");
    expect(scheduled.required).toContain("cancel_reason");
    expect(scheduled.required).not.toContain("status");
  });

  test("cancelling declares the conflict a settling message answers with", () => {
    expect(Object.keys(doc.paths["/scheduled-messages/{id}"].delete.responses)).toContain("409");
  });
});
