import {
  acknowledgmentOutputSchema,
  createTransactionalDomainInputSchema,
  createTransactionalSenderInputSchema,
  getTransactionalDomainInputSchema,
  getTransactionalSenderInputSchema,
  listTransactionalDomainsInputSchema,
  listTransactionalSendersInputSchema,
  transactionalDomainByIdInputSchema,
  transactionalDomainOutputSchema,
  transactionalDomainsOutputSchema,
  transactionalSenderOutputSchema,
  transactionalSendersOutputSchema,
  updateTransactionalSenderInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerTransactionalTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_transactional_domains",
    title: "List Transactional Domains",
    description: "List transactional subdomains with DNS records.",
    inputSchema: listTransactionalDomainsInputSchema,
    outputSchema: transactionalDomainsOutputSchema,
    run: async () => ({
      transactional_domains: await client.transactionalDomains.list(),
    }),
  });

  defineTool({
    name: "shipmail_create_transactional_domain",
    title: "Create Transactional Domain",
    description:
      "Setup step 1: a subdomain of a verified domain. Publish dns_records. Same values resume a setup.",
    inputSchema: createTransactionalDomainInputSchema,
    outputSchema: transactionalDomainOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      transactional_domain: await client.transactionalDomains.create(
        stripIdempotencyKey(args),
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_get_transactional_domain",
    title: "Get Transactional Domain",
    description: "Get a transactional subdomain with DNS records.",
    inputSchema: getTransactionalDomainInputSchema,
    outputSchema: transactionalDomainOutputSchema,
    run: async ({ id }) => ({
      transactional_domain: await client.transactionalDomains.get(id),
    }),
  });

  defineTool({
    name: "shipmail_verify_transactional_domain",
    title: "Verify Transactional Domain",
    description: "Setup step 2: check dns_records until verified.",
    inputSchema: transactionalDomainByIdInputSchema,
    outputSchema: transactionalDomainOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      transactional_domain: await client.transactionalDomains.verify(
        args.id,
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_delete_transactional_domain",
    title: "Delete Transactional Domain",
    description: "Refused while any sender, even disabled, uses it.",
    inputSchema: transactionalDomainByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.transactionalDomains.delete(id);
      return { result: { ok: true, id } };
    },
  });

  defineTool({
    name: "shipmail_list_transactional_senders",
    title: "List Transactional Senders",
    description: "List transactional senders this key can reach.",
    inputSchema: listTransactionalSendersInputSchema,
    outputSchema: transactionalSendersOutputSchema,
    run: async ({ domain_id }) => ({
      transactional_senders: await client.transactionalSenders.list(
        domain_id ? { domain_id } : undefined,
      ),
    }),
  });

  defineTool({
    name: "shipmail_create_transactional_sender",
    title: "Create Transactional Sender",
    description:
      "Setup step 3: a sender address on a verified transactional domain. Replies go to mailbox_id.",
    inputSchema: createTransactionalSenderInputSchema,
    outputSchema: transactionalSenderOutputSchema,
    idempotentHint: false,
    run: async (args) => ({
      transactional_sender: await client.transactionalSenders.create(
        stripIdempotencyKey(args),
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_get_transactional_sender",
    title: "Get Transactional Sender",
    description: "Get a transactional sender.",
    inputSchema: getTransactionalSenderInputSchema,
    outputSchema: transactionalSenderOutputSchema,
    run: async ({ id }) => ({
      transactional_sender: await client.transactionalSenders.get(id),
    }),
  });

  defineTool({
    name: "shipmail_update_transactional_sender",
    title: "Update Transactional Sender",
    description:
      "Disable, enable, move replies to mailbox_id (applied first) or refuse disposable domains.",
    inputSchema: updateTransactionalSenderInputSchema,
    outputSchema: transactionalSenderOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, idempotency_key: _key, ...params } = args;
      return {
        transactional_sender: await client.transactionalSenders.update(
          id,
          params,
          mutationOptions(args),
        ),
      };
    },
  });
}
