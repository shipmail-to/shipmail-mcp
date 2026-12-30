import {
  acknowledgmentOutputSchema,
  createDomainInputSchema,
  dnsSetupLinkOutputSchema,
  domainDnsRecordsOutputSchema,
  domainHealthOutputSchema,
  domainLogoOutputSchema,
  domainOutputSchema,
  domainSearchOutputSchema,
  domainsOutputSchema,
  getByIdInputSchema,
  idempotentByIdInputSchema,
  listDomainsInputSchema,
  searchDomainsInputSchema,
  updateDomainInputSchema,
  uploadDomainLogoInputSchema,
  verificationOutputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerDomainTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_domains",
    title: "List Domains",
    description: "List domains.",
    inputSchema: listDomainsInputSchema,
    outputSchema: domainsOutputSchema,
    run: async (args) => client.domains.list(args),
  });

  defineTool({
    name: "shipmail_get_domain",
    title: "Get Domain",
    description: "Get a domain with verification state.",
    inputSchema: getByIdInputSchema,
    outputSchema: domainOutputSchema,
    run: async ({ id }) => ({
      domain: await client.domains.get(id),
    }),
  });

  defineTool({
    name: "shipmail_get_domain_dns_records",
    title: "Get Domain DNS Records",
    description: "DNS records the domain needs, with live observed values.",
    inputSchema: getByIdInputSchema,
    outputSchema: domainDnsRecordsOutputSchema,
    run: async ({ id }) => ({
      dns_records: await client.domains.getDnsRecords(id),
    }),
  });

  defineTool({
    name: "shipmail_get_domain_health",
    title: "Get Domain Health",
    description: "MX, SPF, DKIM, DMARC, Spamhaus and 30 days of delivery by provider.",
    inputSchema: getByIdInputSchema,
    outputSchema: domainHealthOutputSchema,
    run: async ({ id }) => ({
      health: await client.domains.getHealth(id),
    }),
  });

  defineTool({
    name: "shipmail_create_domain",
    title: "Create Domain",
    description: "Add a domain you own. Buys nothing.",
    inputSchema: createDomainInputSchema,
    outputSchema: domainOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      domain: await client.domains.create(stripIdempotencyKey(args), mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_update_domain",
    title: "Update Domain",
    description: "Set the public booking name or the catch-all mailbox.",
    inputSchema: updateDomainInputSchema,
    outputSchema: domainOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      domain: await client.domains.update(
        args.id,
        {
          catch_all_mailbox_id: args.catch_all_mailbox_id,
          public_name: args.public_name,
        },
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_upload_domain_logo",
    title: "Upload Domain Logo",
    description: "PNG or JPEG up to 1 MiB.",
    inputSchema: uploadDomainLogoInputSchema,
    outputSchema: domainLogoOutputSchema,
    idempotentHint: true,
    run: ({ id, content_type, data_base64 }) =>
      client.domains.uploadLogo(id, Buffer.from(data_base64, "base64"), content_type),
  });

  defineTool({
    name: "shipmail_remove_domain_logo",
    title: "Remove Domain Logo",
    description: "Remove a domain's public logo.",
    inputSchema: getByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.domains.removeLogo(id);
      return { result: { ok: true, id } };
    },
  });

  defineTool({
    name: "shipmail_delete_domain",
    title: "Delete Domain",
    description: "Delete a domain with its mailboxes and settings.",
    inputSchema: getByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.domains.delete(id);
      return { result: { ok: true, id } };
    },
  });

  defineTool({
    name: "shipmail_verify_domain",
    title: "Verify Domain",
    description: "Recheck DNS and verification now.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: verificationOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      verification: await client.domains.verify(args.id, mutationOptions(args)),
    }),
  });

  // One tool for the 3 kinds of domain keeps the tool list within the connector directory's limit.
  defineTool({
    name: "shipmail_create_dns_setup_link",
    title: "Create DNS Setup Link",
    description:
      "Link for the DNS owner of a mailbox, newsletter or transactional domain to add its records without a Shipmail account. Turns off the previous link. Shown once.",
    inputSchema: getByIdInputSchema,
    outputSchema: dnsSetupLinkOutputSchema,
    idempotentHint: false,
    run: async ({ id }) => {
      const domains = id.startsWith("nwsdom_")
        ? client.newsletters.domains
        : id.startsWith("txdom_")
          ? client.transactionalDomains
          : client.domains;
      return { dns_setup_link: await domains.createDnsSetupLink(id) };
    },
  });

  defineTool({
    name: "shipmail_search_domains",
    title: "Search Domains",
    description: "Search domains to buy. Buys nothing.",
    inputSchema: searchDomainsInputSchema,
    outputSchema: domainSearchOutputSchema,
    run: async (args) => client.domains.search(args),
  });
}
