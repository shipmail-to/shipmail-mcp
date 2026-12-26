import type { McpServer } from "@modelcontextprotocol/server";
import type { ShipmailClient } from "shipmail";

import { registerAudienceWebsiteTools } from "./tools/audience-website.js";
import { registerAudienceTools } from "./tools/audiences.js";
import { registerAutomationTools } from "./tools/automations.js";
import { registerBookingSettingsTools, registerBookingTools } from "./tools/booking.js";
import { registerCalendarTools } from "./tools/calendar.js";
import { registerCredentialTools } from "./tools/credentials.js";
import { registerCustomerTools } from "./tools/customers.js";
import {
  createToolRegistrar,
  type ToolContext,
  type ToolRegistrationResult,
} from "./tools/define-tool.js";
import { registerDomainTools } from "./tools/domains.js";
import { registerFileTools } from "./tools/files.js";
import { registerInboxActionTools, registerInboxTools } from "./tools/inbox.js";
import { registerInboxDraftTools } from "./tools/inbox-drafts.js";
import { registerMailboxDeliveryTools } from "./tools/mailbox-delivery.js";
import { registerMailboxFolderTools } from "./tools/mailbox-folders.js";
import { registerMailboxLookupTools, registerMailboxTools } from "./tools/mailboxes.js";
import { registerMemberTools } from "./tools/members.js";
import { registerMessageTools } from "./tools/messages.js";
import { registerNewsletterFlowTools } from "./tools/newsletter-flows.js";
import { registerNewsletterTools } from "./tools/newsletters.js";
import { registerOrganizationTools } from "./tools/organization.js";
import type { GrantedOrganization } from "./tools/organization-param.js";
import { registerReplyScanTools } from "./tools/reply-scans.js";
import { registerSubscriberTools } from "./tools/subscribers.js";
import { registerSuppressionTools } from "./tools/suppressions.js";
import { registerTemplateTools } from "./tools/templates.js";
import { registerTransactionalTools } from "./tools/transactional.js";
import { registerWebhookTools } from "./tools/webhooks.js";

export type { ToolRegistrationResult };

// All MCP tools are prefixed `shipmail_` so they cannot be shadowed or
// confused with same-named tools registered by peer MCP servers in the same
// host. Earlier drafts used bare names (`send_message`, `delete_domain`) which
// collide trivially across MCP ecosystems.

/** In the order `tools/list` answers. */
const TOOL_GROUPS: readonly ((context: ToolContext) => void)[] = [
  registerOrganizationTools,
  registerDomainTools,
  registerMailboxLookupTools,
  registerCredentialTools,
  registerTransactionalTools,
  registerMailboxTools,
  registerMailboxFolderTools,
  registerInboxTools,
  registerInboxDraftTools,
  registerInboxActionTools,
  registerMailboxDeliveryTools,
  registerReplyScanTools,
  registerMessageTools,
  registerMemberTools,
  registerWebhookTools,
  registerSuppressionTools,
  registerCustomerTools,
  registerTemplateTools,
  registerNewsletterTools,
  registerAudienceTools,
  registerAudienceWebsiteTools,
  registerNewsletterFlowTools,
  registerSubscriberTools,
  registerCalendarTools,
  registerAutomationTools,
  registerBookingSettingsTools,
  registerFileTools,
  registerBookingTools,
];

export function registerTools(
  server: McpServer,
  client: ShipmailClient,
  allowedTools?: ReadonlySet<string>,
  grantedOrganizations: readonly GrantedOrganization[] = [],
): ToolRegistrationResult {
  const { defineTool, knownTools, enabledTools } = createToolRegistrar(
    server,
    allowedTools,
    grantedOrganizations.map((entry) => entry.id),
  );
  for (const register of TOOL_GROUPS) register({ defineTool, client, grantedOrganizations });

  if (allowedTools) {
    const unknown = [...allowedTools].filter((name) => !knownTools.includes(name));
    if (unknown.length > 0) {
      throw new Error(`Unknown Shipmail MCP tool(s): ${unknown.join(", ")}`);
    }
  }

  return { knownTools, enabledTools };
}
