import { NEWSLETTER_ASSET_UPLOADER_RESOURCE_URI } from "../newsletter-asset-component.js";
import {
  acknowledgmentOutputSchema,
  createNewsletterDomainInputSchema,
  createNewsletterFromChangelogInputSchema,
  createNewsletterInputSchema,
  createNewsletterSenderIdentityInputSchema,
  getByIdInputSchema,
  getNewsletterDomainInputSchema,
  getNewsletterRecipientByEmailInputSchema,
  getNewsletterSenderIdentityInputSchema,
  idempotentByIdInputSchema,
  listNewsletterAssetsInputSchema,
  listNewsletterRecipientsInputSchema,
  listNewslettersInputSchema,
  listNewsletterStartingPointsInputSchema,
  newsletterAssetOutputSchema,
  newsletterAssetsOutputSchema,
  newsletterAssetUploaderOutputSchema,
  newsletterAssetUploadPreparationOutputSchema,
  newsletterDomainByIdInputSchema,
  newsletterDomainOutputSchema,
  newsletterDomainsOutputSchema,
  newsletterOutputSchema,
  newsletterPreflightOutputSchema,
  newsletterPreviewImagesOutputSchema,
  newsletterPreviewOutputSchema,
  newsletterRecipientOutputSchema,
  newsletterRecipientsOutputSchema,
  newsletterSenderIdentitiesOutputSchema,
  newsletterSenderIdentityByIdInputSchema,
  newsletterSenderIdentityOutputSchema,
  newslettersOutputSchema,
  newsletterStartingPointsOutputSchema,
  newsletterTestSendOutputSchema,
  prepareNewsletterAssetUploadInputSchema,
  previewNewsletterImagesInputSchema,
  previewNewsletterInputSchema,
  registerNewsletterAssetInputSchema,
  scheduleNewsletterInputSchema,
  sendNewsletterTestInputSchema,
  sendNewsletterToMoreInputSchema,
  updateNewsletterInputSchema,
  updateNewsletterSenderIdentityInputSchema,
  uploadNewsletterAssetWithFileInputSchema,
} from "../schemas.js";
import { type ToolContext, withMeta } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";
import { withPictures } from "./preview-pictures.js";

export function registerNewsletterTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_newsletters",
    title: "List Newsletters",
    description: "List newsletter drafts and sends.",
    inputSchema: listNewslettersInputSchema,
    outputSchema: newslettersOutputSchema,
    run: async (args) => client.newsletters.list(args),
  });

  defineTool({
    name: "shipmail_list_newsletter_domains",
    title: "List Newsletter Domains",
    description: "List newsletter sending domains and their status.",
    inputSchema: listNewslettersInputSchema,
    outputSchema: newsletterDomainsOutputSchema,
    run: async (args) => client.newsletters.domains.list(args),
  });

  defineTool({
    name: "shipmail_get_newsletter_domain",
    title: "Get Newsletter Domain",
    description: "Status and the DNS records to publish.",
    inputSchema: getNewsletterDomainInputSchema,
    outputSchema: newsletterDomainOutputSchema,
    run: async ({ id }) => ({
      newsletter_domain: await client.newsletters.domains.get(id),
    }),
  });

  defineTool({
    name: "shipmail_create_newsletter_domain",
    title: "Create Newsletter Domain",
    description:
      "Set up a newsletter sending domain. Omit subdomain for news, or set it to null for the main domain. Publish dns_records, then verify. Calling again resumes a partial setup.",
    inputSchema: createNewsletterDomainInputSchema,
    outputSchema: newsletterDomainOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      newsletter_domain: await client.newsletters.domains.create(
        stripIdempotencyKey(args),
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_verify_newsletter_domain",
    title: "Verify Newsletter Domain",
    description: "Check DNS records now. Call again later while one is pending.",
    inputSchema: newsletterDomainByIdInputSchema,
    outputSchema: newsletterDomainOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      newsletter_domain: await client.newsletters.domains.verify(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_delete_newsletter_domain",
    title: "Delete Newsletter Domain",
    description: "Refused while a draft or active newsletter uses it.",
    inputSchema: newsletterDomainByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.newsletters.domains.delete(id);
      return { result: { ok: true, id } };
    },
  });

  defineTool({
    name: "shipmail_list_newsletter_sender_identities",
    title: "List Newsletter Sender Identities",
    description: "List newsletter sender identities.",
    inputSchema: listNewslettersInputSchema,
    outputSchema: newsletterSenderIdentitiesOutputSchema,
    run: async (args) => client.newsletters.senderIdentities.list(args),
  });

  defineTool({
    name: "shipmail_get_newsletter_sender_identity",
    title: "Get Newsletter Sender Identity",
    description: "Get a newsletter sender identity.",
    inputSchema: getNewsletterSenderIdentityInputSchema,
    outputSchema: newsletterSenderIdentityOutputSchema,
    run: async ({ id }) => ({
      newsletter_sender_identity: await client.newsletters.senderIdentities.get(id),
    }),
  });

  defineTool({
    name: "shipmail_create_newsletter_sender_identity",
    title: "Create Newsletter Sender Identity",
    description: "Create a newsletter sender identity on a newsletter domain.",
    inputSchema: createNewsletterSenderIdentityInputSchema,
    outputSchema: newsletterSenderIdentityOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      newsletter_sender_identity: await client.newsletters.senderIdentities.create(
        stripIdempotencyKey(args),
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_update_newsletter_sender_identity",
    title: "Update Newsletter Sender Identity",
    description: "Omitted fields stay.",
    inputSchema: updateNewsletterSenderIdentityInputSchema,
    outputSchema: newsletterSenderIdentityOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, idempotency_key: _key, ...params } = args;
      return {
        newsletter_sender_identity: await client.newsletters.senderIdentities.update(
          id,
          params,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_delete_newsletter_sender_identity",
    title: "Delete Newsletter Sender Identity",
    description: "Refused while a newsletter uses it.",
    inputSchema: newsletterSenderIdentityByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.newsletters.senderIdentities.delete(id);
      return { result: { ok: true, id } };
    },
  });

  defineTool({
    name: "shipmail_list_newsletter_assets",
    title: "List Newsletter Assets",
    description: "List reusable newsletter images and videos.",
    inputSchema: listNewsletterAssetsInputSchema,
    outputSchema: newsletterAssetsOutputSchema,
    run: async (args) => client.newsletters.assets.list(args),
  });

  defineTool({
    name: "shipmail_register_newsletter_asset",
    title: "Register Newsletter Asset",
    description: "Register a Shipmail-hosted image or video URL as an asset.",
    inputSchema: registerNewsletterAssetInputSchema,
    outputSchema: newsletterAssetOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      asset: await client.newsletters.assets.registerFromUrl(
        stripIdempotencyKey(args),
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_upload_newsletter_asset_with_file",
    title: "Upload Newsletter Media With File",
    description:
      "Open a review card for a conversation or library image or video, on hosts with MCP Apps. It uploads only when the user presses its button.",
    inputSchema: uploadNewsletterAssetWithFileInputSchema,
    outputSchema: newsletterAssetUploaderOutputSchema,
    _meta: {
      ui: { resourceUri: NEWSLETTER_ASSET_UPLOADER_RESOURCE_URI },
      "openai/outputTemplate": NEWSLETTER_ASSET_UPLOADER_RESOURCE_URI,
      "openai/widgetAccessible": true,
      "openai/fileParams": ["file"],
      "openai/toolInvocation/invoking": "Opening newsletter media review",
      "openai/toolInvocation/invoked": "Newsletter media ready for review",
    },
    run: async ({ file }) => ({
      ready: true,
      filename: file.file_name ?? "Selected file",
    }),
  });

  defineTool({
    name: "shipmail_prepare_newsletter_asset_upload",
    title: "Prepare Newsletter Asset Upload",
    description:
      "Five-minute upload for a local file the user named. PUT the bytes to upload_url with upload_headers (and the JPEG poster for a video), then POST an empty body to complete_url. Never pass base64 or show the URL.",
    inputSchema: prepareNewsletterAssetUploadInputSchema,
    outputSchema: newsletterAssetUploadPreparationOutputSchema,
    _meta: {
      "openai/widgetAccessible": true,
    },
    run: async ({ filename, content_type, size, sha256 }) => {
      const prepared = await client.newsletters.assets.prepareUpload({
        filename,
        content_type,
        size,
        sha256,
      });
      const base = {
        filename: prepared.filename,
        content_type: prepared.content_type,
        size: prepared.size,
        sha256: prepared.sha256,
        upload_url: prepared.upload_url,
        upload_method: prepared.upload_method,
        upload_headers: prepared.upload_headers,
        complete_url: prepared.complete_url,
        complete_method: prepared.complete_method,
        expires_at: prepared.expires_at,
      };
      return prepared.kind === "image"
        ? withMeta(
            { prepared_upload: { ...base, kind: "image" } },
            {
              upload_url: prepared.upload_url,
              upload_headers: prepared.upload_headers,
              complete_url: prepared.complete_url,
            },
          )
        : withMeta(
            {
              prepared_upload: {
                ...base,
                kind: "video",
                thumbnail_upload_url: prepared.thumbnail_upload_url,
                thumbnail_upload_method: prepared.thumbnail_upload_method,
                thumbnail_upload_headers: prepared.thumbnail_upload_headers,
              },
            },
            {
              upload_url: prepared.upload_url,
              upload_headers: prepared.upload_headers,
              thumbnail_upload_url: prepared.thumbnail_upload_url,
              thumbnail_upload_headers: prepared.thumbnail_upload_headers,
              complete_url: prepared.complete_url,
            },
          );
    },
  });

  defineTool({
    name: "shipmail_get_newsletter",
    title: "Get Newsletter",
    description: "Fetch a newsletter with content and delivery counters.",
    inputSchema: getByIdInputSchema,
    outputSchema: newsletterOutputSchema,
    run: async ({ id }) => ({
      newsletter: await client.newsletters.get(id),
    }),
  });

  defineTool({
    name: "shipmail_preview_newsletter",
    title: "Preview Newsletter",
    description:
      "Render a newsletter as delivered, with warnings. A subscriber preview of a skipped reader fails with not found.",
    inputSchema: previewNewsletterInputSchema,
    outputSchema: newsletterPreviewOutputSchema,
    run: async (args) => ({
      preview: await client.newsletters.preview(
        args.id,
        args.preview_as === undefined && args.design === undefined
          ? undefined
          : {
              ...(args.preview_as ? { preview_as: args.preview_as } : {}),
              ...(args.design ? { design: args.design } : {}),
            },
      ),
    }),
  });

  defineTool({
    name: "shipmail_preview_newsletter_images",
    title: "Preview Newsletter Images",
    description:
      "Pictures of a newsletter as a sample subscriber receives it, on a desktop, on a phone or in dark mode.",
    inputSchema: previewNewsletterImagesInputSchema,
    outputSchema: newsletterPreviewImagesOutputSchema,
    run: async ({ id, ...params }) =>
      withPictures(await client.newsletters.previewImages(id, params)),
  });

  defineTool({
    name: "shipmail_list_newsletter_starting_points",
    title: "List Newsletter Starting Points",
    description:
      "Ready designs, layouts, and the organization's saved templates and sections. Pass id for the content of one, then edit it into your own.",
    inputSchema: listNewsletterStartingPointsInputSchema,
    outputSchema: newsletterStartingPointsOutputSchema,
    run: async (args) => client.newsletters.listStartingPoints(args),
  });

  defineTool({
    name: "shipmail_list_newsletter_recipients",
    title: "List Newsletter Recipients",
    description:
      "List each reader's result for a newsletter, newest first. Filter by status or reason. Needs audiences:read too.",
    inputSchema: listNewsletterRecipientsInputSchema,
    outputSchema: newsletterRecipientsOutputSchema,
    run: async ({ id, ...params }) => client.newsletters.recipients.list(id, params),
  });

  defineTool({
    name: "shipmail_get_newsletter_recipient_by_email",
    title: "Get Newsletter Recipient by Email",
    description:
      "Get one reader's result for a newsletter by email address. Not found when the address was not a recipient. Needs audiences:read too.",
    inputSchema: getNewsletterRecipientByEmailInputSchema,
    outputSchema: newsletterRecipientOutputSchema,
    run: async ({ id, email }) => ({
      recipient: await client.newsletters.recipients.getByEmail(id, email),
    }),
  });

  defineTool({
    name: "shipmail_create_newsletter",
    title: "Create Newsletter",
    description: "Create a newsletter draft from blocks or content_markdown.",
    inputSchema: createNewsletterInputSchema,
    outputSchema: newsletterOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      newsletter: await client.newsletters.create(stripIdempotencyKey(args), mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_create_newsletter_from_changelog",
    title: "Create Newsletter From Changelog",
    description: "Draft a newsletter from changelog entries.",
    inputSchema: createNewsletterFromChangelogInputSchema,
    outputSchema: newsletterOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      newsletter: await client.newsletters.createFromChangelog(
        stripIdempotencyKey(args),
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_update_newsletter",
    title: "Update Newsletter",
    description:
      "Omitted fields keep their current value, except view_in_browser, which follows an archive_visibility change. A content, presentation or audience change returns it to draft and clears scheduled_at: test and schedule again. body_text alone updates the plain-text override. Concurrent saves return 409.",
    inputSchema: updateNewsletterInputSchema,
    outputSchema: newsletterOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, ...rest } = stripIdempotencyKey(args);
      return {
        newsletter: await client.newsletters.update(
          id,
          {
            ...(rest.audience_id !== undefined ? { audience_id: rest.audience_id } : {}),
            ...(rest.sender_identity_id !== undefined
              ? { sender_identity_id: rest.sender_identity_id }
              : {}),
            ...(rest.name !== undefined ? { name: rest.name } : {}),
            ...(rest.subject !== undefined ? { subject: rest.subject } : {}),
            ...(rest.preview_text !== undefined ? { preview_text: rest.preview_text } : {}),
            ...(rest.body_html !== undefined ? { body_html: rest.body_html } : {}),
            ...(rest.body_text !== undefined ? { body_text: rest.body_text } : {}),
            ...(rest.blocks !== undefined ? { blocks: rest.blocks } : {}),
            ...(rest.content_markdown !== undefined
              ? { content_markdown: rest.content_markdown }
              : {}),
            ...(rest.send_window_hours !== undefined
              ? { send_window_hours: rest.send_window_hours }
              : {}),
            ...(rest.archive_visibility !== undefined
              ? { archive_visibility: rest.archive_visibility }
              : {}),
            ...(rest.publish_target !== undefined ? { publish_target: rest.publish_target } : {}),
            ...(rest.view_in_browser !== undefined
              ? { view_in_browser: rest.view_in_browser }
              : {}),
            ...(rest.feed_entry_url !== undefined ? { feed_entry_url: rest.feed_entry_url } : {}),
            ...(rest.styling_mode !== undefined ? { styling_mode: rest.styling_mode } : {}),
            ...(rest.track_engagement !== undefined
              ? { track_engagement: rest.track_engagement }
              : {}),
            ...(rest.add_utm_tags !== undefined ? { add_utm_tags: rest.add_utm_tags } : {}),
            ...(rest.subject_b !== undefined ? { subject_b: rest.subject_b } : {}),
            ...(rest.subject_test_percent !== undefined
              ? { subject_test_percent: rest.subject_test_percent }
              : {}),
            ...(rest.subject_test_hours !== undefined
              ? { subject_test_hours: rest.subject_test_hours }
              : {}),
            ...(rest.topics !== undefined ? { topics: rest.topics } : {}),
          },
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_duplicate_newsletter",
    title: "Duplicate Newsletter Draft",
    description: "Copy a newsletter draft into a new draft.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: newsletterOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      newsletter: await client.newsletters.duplicate(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_run_newsletter_preflight",
    title: "Run Newsletter Preflight",
    description: "Run preflight checks for a newsletter.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: newsletterPreflightOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      preflight: await client.newsletters.preflight(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_send_newsletter_test",
    title: "Send Newsletter Test",
    description: "Send a newsletter test email to one recipient.",
    inputSchema: sendNewsletterTestInputSchema,
    outputSchema: newsletterTestSendOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      test_send: await client.newsletters.sendTest(
        args.id,
        { recipient_email: args.recipient_email },
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_schedule_newsletter",
    title: "Schedule Newsletter",
    description: "Schedule delivery to the audience.",
    inputSchema: scheduleNewsletterInputSchema,
    outputSchema: newsletterOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      newsletter: await client.newsletters.schedule(
        args.id,
        {
          scheduled_at: args.scheduled_at,
          ...(args.limit !== undefined && args.limit !== null ? { limit: args.limit } : {}),
        },
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_send_newsletter_to_more",
    title: "Send Newsletter To More Subscribers",
    description: "Send a limited newsletter to more held subscribers. Nobody gets it twice.",
    inputSchema: sendNewsletterToMoreInputSchema,
    outputSchema: newsletterOutputSchema,
    idempotentHint: false,
    run: async (args) => ({
      newsletter: await client.newsletters.sendToMore(
        args.id,
        args.count !== undefined && args.count !== null ? { count: args.count } : {},
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_cancel_newsletter",
    title: "Cancel Newsletter",
    description: "Cancel a scheduled, paused or sending newsletter. Sent messages stay sent.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: newsletterOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      newsletter: await client.newsletters.cancel(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_resume_newsletter",
    title: "Resume Newsletter",
    description: "Resume a paused newsletter delivery.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: newsletterOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      newsletter: await client.newsletters.resume(args.id, mutationOptions(args)),
    }),
  });
}
