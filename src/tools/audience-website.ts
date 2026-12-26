import {
  acknowledgmentOutputSchema,
  audienceAuthorOutputSchema,
  audienceAuthorsOutputSchema,
  audienceWebsiteOutputSchema,
  audienceWebsitePreviewOutputSchema,
  createAudienceAuthorInputSchema,
  deleteAudienceAuthorInputSchema,
  getByIdInputSchema,
  idempotentByIdInputSchema,
  previewAudienceWebsiteInputSchema,
  setAudienceWebsiteDomainInputSchema,
  updateAudienceAuthorInputSchema,
  updateAudienceWebsiteInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";
import { withPictures } from "./preview-pictures.js";

/** The newsletter website of an audience, and the authors its issues can be by. */
export function registerAudienceWebsiteTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_get_audience_website",
    title: "Get Newsletter Website",
    description:
      "Get an audience's newsletter website: address, texts, author, design, domain and DNS records.",
    inputSchema: getByIdInputSchema,
    outputSchema: audienceWebsiteOutputSchema,
    run: async ({ id }) => ({ website: await client.audiences.website.get(id) }),
  });

  defineTool({
    name: "shipmail_preview_audience_website",
    title: "Preview Newsletter Website",
    description:
      "Show the website with changes on a page that opens for 1 hour without a sign-in. Saves nothing.",
    inputSchema: previewAudienceWebsiteInputSchema,
    outputSchema: audienceWebsitePreviewOutputSchema,
    run: async ({ audience_id, ...params }) =>
      withPictures(await client.audiences.website.preview(audience_id, params)),
  });

  defineTool({
    name: "shipmail_update_audience_website",
    title: "Update Newsletter Website",
    description:
      "Change only the fields sent; null clears one. Readers of a published website see it at once. Fields in design_locked_fields follow the published newsletter design.",
    inputSchema: updateAudienceWebsiteInputSchema,
    outputSchema: audienceWebsiteOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, ...params } = stripIdempotencyKey(args);
      return {
        website: await client.audiences.website.update(audience_id, params, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_publish_audience_website",
    title: "Publish Newsletter Website",
    description: "Put the website online at its address.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: audienceWebsiteOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      website: await client.audiences.website.publish(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_unpublish_audience_website",
    title: "Unpublish Newsletter Website",
    description: "Take the website offline. Its settings stay.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: audienceWebsiteOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      website: await client.audiences.website.unpublish(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_set_audience_website_domain",
    title: "Set Newsletter Website Domain",
    description:
      "Serve the website on the user's own hostname, such as news.example.com. Returns the DNS records to add.",
    inputSchema: setAudienceWebsiteDomainInputSchema,
    outputSchema: audienceWebsiteOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, ...params } = stripIdempotencyKey(args);
      return {
        website: await client.audiences.website.setDomain(
          audience_id,
          params,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_check_audience_website_domain",
    title: "Check Newsletter Website Domain",
    description: "Look up the domain's DNS records now.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: audienceWebsiteOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      website: await client.audiences.website.checkDomain(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_remove_audience_website_domain",
    title: "Remove Newsletter Website Domain",
    description: "Return the website to its Shipmail address.",
    inputSchema: getByIdInputSchema,
    outputSchema: audienceWebsiteOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => ({ website: await client.audiences.website.removeDomain(id) }),
  });

  defineTool({
    name: "shipmail_list_audience_authors",
    title: "List Newsletter Authors",
    description: "List the authors an audience's issues can be by.",
    inputSchema: getByIdInputSchema,
    outputSchema: audienceAuthorsOutputSchema,
    run: async ({ id }) => client.audiences.authors.list(id),
  });

  defineTool({
    name: "shipmail_create_audience_author",
    title: "Create Newsletter Author",
    description: "Add an author. Set author_id on an issue to use it.",
    inputSchema: createAudienceAuthorInputSchema,
    outputSchema: audienceAuthorOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, ...params } = stripIdempotencyKey(args);
      return {
        author: await client.audiences.authors.create(audience_id, params, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_update_audience_author",
    title: "Update Newsletter Author",
    description: "Change an author's name, photo, visibility or reply mailbox.",
    inputSchema: updateAudienceAuthorInputSchema,
    outputSchema: audienceAuthorOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, author_id, ...params } = stripIdempotencyKey(args);
      return {
        author: await client.audiences.authors.update(
          audience_id,
          author_id,
          params,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_delete_audience_author",
    title: "Delete Newsletter Author",
    description: "Delete an author. Their issues show the website's own author.",
    inputSchema: deleteAudienceAuthorInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ audience_id, author_id }) => {
      await client.audiences.authors.delete(audience_id, author_id);
      return { result: { ok: true, id: author_id } };
    },
  });
}
