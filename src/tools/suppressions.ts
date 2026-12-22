import { type SuppressionListReason, type SuppressionScope } from "shipmail";

import {
  addSuppressionInputSchema,
  listSuppressionsInputSchema,
  newsletterOptOutLiftOutputSchema,
  removeSuppressionInputSchema,
  removeSuppressionOutputSchema,
  removeSuppressionsBatchInputSchema,
  removeSuppressionsBatchOutputSchema,
  resubscribeNewsletterOptOutInputSchema,
  suppressionOutputSchema,
  suppressionsOutputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";

export function registerSuppressionTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_suppressions",
    title: "List Suppressions",
    description:
      "List suppressions and newsletter opt-outs, newest first; source tells them apart. A credential limited to some mailboxes, domains or audiences must pass email. expires_at is null when permanent; a soft bounce lasts 30 days. Scope all blocks every send, MCP sends included; only mail a person writes in a mailbox ignores a soft_bounce. A complaint blocks only its kind: marketing, transactional or mailbox. Only resubscribing lifts an opt-out.",
    inputSchema: listSuppressionsInputSchema,
    outputSchema: suppressionsOutputSchema,
    run: async (args) => {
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
    },
  });

  defineTool({
    name: "shipmail_add_suppression",
    title: "Add Suppression",
    description:
      "Suppress an address (reason manual). An active entry is returned instead, widened to all if asked; a permanent one never shortens.",
    inputSchema: addSuppressionInputSchema,
    outputSchema: suppressionOutputSchema,
    idempotentHint: true,
    run: async ({ email, scope }) => ({
      suppression: await client.suppressions.create(
        scope === undefined ? { email } : { email, scope },
      ),
    }),
  });

  defineTool({
    name: "shipmail_remove_suppression",
    title: "Remove Suppression",
    description:
      "Remove one address's bounce, complaint or manual suppression. Opt-outs stay: newsletter_optout_remains says so, and an address with only an opt-out returns a conflict. Refused to a credential limited to some mailboxes, domains or audiences.",
    inputSchema: removeSuppressionInputSchema,
    outputSchema: removeSuppressionOutputSchema,
    idempotentHint: true,
    run: async ({ email }) => {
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
    },
  });

  defineTool({
    name: "shipmail_remove_suppressions_batch",
    title: "Remove Suppressions in Bulk",
    description:
      "Up to 500 addresses, one result each in order. Retry failed ones; skipped_consent_opt_out means only an opt-out. Refused to a credential limited to some mailboxes, domains or audiences.",
    inputSchema: removeSuppressionsBatchInputSchema,
    outputSchema: removeSuppressionsBatchOutputSchema,
    idempotentHint: true,
    run: async ({ emails }) => client.suppressions.removeBatch({ emails }),
  });

  defineTool({
    name: "shipmail_resubscribe_newsletter_opt_out",
    title: "Lift Newsletter Opt-Out",
    description:
      "Lift an address's organization-wide newsletter opt-out after the reader opted in again. Audience statuses stay. Conflict while a suppression blocks newsletters; not found without an opt-out. Needs audiences:write on a key for all audiences.",
    inputSchema: resubscribeNewsletterOptOutInputSchema,
    outputSchema: newsletterOptOutLiftOutputSchema,
    idempotentHint: false,
    run: async ({ email, consent_source }) => ({
      lift: await client.suppressions.resubscribe(email, { consent_source }),
    }),
  });
}
