import type { ShipmailClient } from "shipmail";

import {
  organizationAccessOutputSchema,
  organizationAiSettingsOutputSchema,
  organizationOutputSchema,
  searchDocsInputSchema,
  searchDocsOutputSchema,
  statusOutputSchema,
  updateOrganizationAiSettingsInputSchema,
  updateOrganizationInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { emptyInputSchema } from "./empty-input.js";
import { mutationOptions } from "./idempotency.js";
import type { GrantedOrganization } from "./organization-param.js";

const STATUS_CONTEXT_TIMEOUT_MS = 3_000;

type Capabilities = Awaited<ReturnType<ShipmailClient["capabilities"]["get"]>>;

async function connectionContext(
  client: ShipmailClient,
  grantedOrganizations: readonly GrantedOrganization[],
): Promise<{
  organization_access?: Awaited<ReturnType<ShipmailClient["organization"]["access"]>>;
  permissions?: {
    scopes: readonly string[];
    constraints: Capabilities["constraints"];
  };
  limits?: Capabilities["limits"];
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

export function registerOrganizationTools({
  defineTool,
  client,
  grantedOrganizations,
}: ToolContext): void {
  defineTool({
    name: "shipmail_status",
    title: "Shipmail API Status",
    description:
      "API health, organization, plan, scopes, limits and usage. With several organizations, lists them.",
    outputSchema: statusOutputSchema,
    run: async () => ({
      status: await client.status.get(),
      ...(await connectionContext(client, grantedOrganizations)),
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
    }),
  });

  defineTool({
    name: "shipmail_search_docs",
    title: "Search Shipmail Docs",
    description: "Search the Shipmail docs.",
    inputSchema: searchDocsInputSchema,
    outputSchema: searchDocsOutputSchema,
    run: ({ query, limit }) => client.docs.search({ q: query, limit }),
  });

  defineTool({
    name: "shipmail_get_organization_access",
    title: "Get Organization Access",
    description:
      "Plan, access, trial and limits. After the owner opens the billing link, poll until paid. Never choose or pay for a plan.",
    // Empty, so a connection with several organizations adds organization_id to it.
    inputSchema: emptyInputSchema,
    outputSchema: organizationAccessOutputSchema,
    run: async () => ({
      access: await client.organization.access(),
    }),
  });

  defineTool({
    name: "shipmail_get_organization",
    title: "Get Organization",
    description: "Name and default_timezone, the calendar fallback zone; null means Etc/UTC.",
    outputSchema: organizationOutputSchema,
    run: async () => ({
      organization: await client.organization.get(),
    }),
  });

  defineTool({
    name: "shipmail_update_organization",
    title: "Update Organization",
    description: "IANA zone, or null to clear. Owner or Admin only.",
    inputSchema: updateOrganizationInputSchema,
    outputSchema: organizationOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { idempotency_key: _key, ...params } = args;
      return {
        organization: await client.organization.update(params, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_get_organization_ai_settings",
    title: "Get Organization AI Settings",
    description:
      "models_enabled, automatic_send_enabled (AI replies sent without review) and whether each is in effect.",
    outputSchema: organizationAiSettingsOutputSchema,
    run: async () => ({ ai_settings: await client.organization.getAiSettings() }),
  });

  defineTool({
    name: "shipmail_update_organization_ai_settings",
    title: "Update Organization AI Settings",
    description: "Turn models_enabled on or off, only when the user asks. Owner or Admin only.",
    inputSchema: updateOrganizationAiSettingsInputSchema,
    outputSchema: organizationAiSettingsOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { idempotency_key: _key, ...params } = args;
      return {
        ai_settings: await client.organization.updateAiSettings(params, mutationOptions(args)),
      };
    },
  });
}
