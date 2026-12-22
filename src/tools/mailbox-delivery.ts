import {
  acknowledgmentOutputSchema,
  autoReplyInputSchema,
  createMailboxAliasInputSchema,
  createMailboxForwardingInputSchema,
  deleteMailboxAliasInputSchema,
  deleteMailboxForwardingInputSchema,
  getByIdInputSchema,
  injectSandboxInboundInputSchema,
  mailboxAliasListOutputSchema,
  mailboxAliasOutputSchema,
  mailboxDeliveryRoutingOutputSchema,
  mailboxForwardingListOutputSchema,
  mailboxForwardingOutputSchema,
  mailboxOutputSchema,
  messageOutputSchema,
  resetPasswordInputSchema,
  updateMailboxDeliveryRoutingInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerMailboxDeliveryTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_mailbox_aliases",
    title: "List Mailbox Aliases",
    description: "List aliases.",
    inputSchema: getByIdInputSchema,
    outputSchema: mailboxAliasListOutputSchema,
    run: async ({ id }) => ({
      aliases: await client.mailboxes.listAliases(id),
    }),
  });

  defineTool({
    name: "shipmail_create_mailbox_alias",
    title: "Add Mailbox Alias",
    description: "Counts toward the plan's alias limit.",
    inputSchema: createMailboxAliasInputSchema,
    outputSchema: mailboxAliasOutputSchema,
    idempotentHint: false,
    run: async (args) => ({
      alias: await client.mailboxes.createAlias(
        args.id,
        {
          address: args.address,
          ...(args.domain_id !== undefined ? { domain_id: args.domain_id } : {}),
        },
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_delete_mailbox_alias",
    title: "Remove Mailbox Alias",
    description: "Remove an alias.",
    inputSchema: deleteMailboxAliasInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id, alias_id }) => {
      await client.mailboxes.deleteAlias(id, alias_id);
      return { result: { ok: true, id: alias_id } };
    },
  });

  defineTool({
    name: "shipmail_list_mailbox_forwarding",
    title: "List Mailbox Forwarding",
    description: "List forwarding destinations.",
    inputSchema: getByIdInputSchema,
    outputSchema: mailboxForwardingListOutputSchema,
    run: async ({ id }) => ({ forwarding: await client.mailboxes.listForwarding(id) }),
  });

  defineTool({
    name: "shipmail_create_mailbox_forwarding",
    title: "Add Mailbox Forwarding",
    description: "Starts once the emailed confirmation is accepted. Keeps a copy and skips spam.",
    inputSchema: createMailboxForwardingInputSchema,
    outputSchema: mailboxForwardingOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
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
    }),
  });

  defineTool({
    name: "shipmail_delete_mailbox_forwarding",
    title: "Remove Mailbox Forwarding",
    description: "Refused while a rule forwards to it.",
    inputSchema: deleteMailboxForwardingInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id, forwarding_id }) => {
      await client.mailboxes.deleteForwarding(id, forwarding_id);
      return { result: { ok: true, id: forwarding_id } };
    },
  });

  defineTool({
    name: "shipmail_reset_mailbox_password",
    title: "Reset Mailbox Password",
    description: "Set the supplied password.",
    inputSchema: resetPasswordInputSchema,
    outputSchema: mailboxOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      mailbox: await client.mailboxes.resetPassword(
        args.id,
        { password: args.password },
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_set_auto_reply",
    title: "Set Auto Reply",
    description: "Set auto-reply.",
    inputSchema: autoReplyInputSchema,
    outputSchema: mailboxOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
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
    }),
  });

  defineTool({
    name: "shipmail_get_mailbox_delivery_routing",
    title: "Get Mailbox Delivery Routing",
    description: "How new mail to the primary address is routed. Aliases bypass it.",
    inputSchema: getByIdInputSchema,
    outputSchema: mailboxDeliveryRoutingOutputSchema,
    run: async ({ id }) => ({
      delivery_routing: await client.mailboxes.getDeliveryRouting(id),
    }),
  });

  defineTool({
    name: "shipmail_update_mailbox_delivery_routing",
    title: "Update Mailbox Delivery Routing",
    description: "Fixed and round-robin need a fallback mailbox.",
    inputSchema: updateMailboxDeliveryRoutingInputSchema,
    outputSchema: mailboxDeliveryRoutingOutputSchema,
    idempotentHint: true,
    run: async (args) => {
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
  });

  defineTool({
    name: "shipmail_inject_sandbox_inbound",
    title: "Inject Sandbox Inbound Message",
    description: "Fake inbound mail. Test key only; sends nothing.",
    inputSchema: injectSandboxInboundInputSchema,
    outputSchema: messageOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, ...rest } = stripIdempotencyKey(args);
      return {
        message: await client.mailboxes.injectSandboxInbound(id, rest, mutationOptions(args)),
      };
    },
  });
}
