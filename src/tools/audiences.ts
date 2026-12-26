import {
  acknowledgmentOutputSchema,
  audienceDesignOutputSchema,
  audienceDesignPreviewOutputSchema,
  audienceFeedInputSchema,
  audienceFeedMutationInputSchema,
  audienceFeedOutputSchema,
  audienceOutputSchema,
  audiencesOutputSchema,
  createAudienceInputSchema,
  createSegmentInputSchema,
  deleteSegmentInputSchema,
  getByIdInputSchema,
  getSegmentInputSchema,
  idempotentByIdInputSchema,
  listAudiencesInputSchema,
  listSegmentsInputSchema,
  previewAudienceDesignInputSchema,
  publishAudienceDesignInputSchema,
  segmentOutputSchema,
  segmentsOutputSchema,
  updateAudienceDesignInputSchema,
  updateAudienceFeedInputSchema,
  updateAudienceInputSchema,
  updateSegmentInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";
import { withPictures } from "./preview-pictures.js";

export function registerAudienceTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_audiences",
    title: "List Audiences",
    description: "List audiences with counts.",
    inputSchema: listAudiencesInputSchema,
    outputSchema: audiencesOutputSchema,
    run: async (args) => client.audiences.list(args),
  });

  defineTool({
    name: "shipmail_get_audience",
    title: "Get Audience",
    description: "Fetch a newsletter audience with its counts.",
    inputSchema: getByIdInputSchema,
    outputSchema: audienceOutputSchema,
    run: async ({ id }) => ({
      audience: await client.audiences.get(id),
    }),
  });

  defineTool({
    name: "shipmail_get_audience_design",
    title: "Get Audience Design",
    description: "Get an audience's draft and published design.",
    inputSchema: getByIdInputSchema,
    outputSchema: audienceDesignOutputSchema,
    run: async ({ id }) => ({
      design: await client.audiences.getDesign(id),
    }),
  });

  defineTool({
    name: "shipmail_update_audience_design",
    title: "Update Audience Design Draft",
    description: "Replace an audience's whole draft design. It stays unpublished.",
    inputSchema: updateAudienceDesignInputSchema,
    outputSchema: audienceDesignOutputSchema,
    idempotentHint: true,
    run: async ({ id, design }) => ({
      design: await client.audiences.updateDesign(id, design),
    }),
  });

  defineTool({
    name: "shipmail_publish_audience_design",
    title: "Publish Audience Design",
    description:
      "Ask the user to approve the preview, then pass it as expected_draft; a changed draft returns a conflict. Restyles styled drafts and the website.",
    inputSchema: publishAudienceDesignInputSchema,
    outputSchema: audienceDesignOutputSchema,
    idempotentHint: false,
    run: async ({ id, expected_draft }) => ({
      design: await client.audiences.publishDesign(id, expected_draft),
    }),
  });

  defineTool({
    name: "shipmail_preview_audience_design",
    title: "Preview Audience Design",
    description: "Pictures of a sample email in a design, or in the saved draft. Saves nothing.",
    inputSchema: previewAudienceDesignInputSchema,
    outputSchema: audienceDesignPreviewOutputSchema,
    run: async ({ id, views, ...params }) =>
      withPictures(
        await client.audiences.previewDesign(id, { ...params, views: views ?? ["desktop"] }),
      ),
  });

  defineTool({
    name: "shipmail_create_audience",
    title: "Create Audience",
    description: "Create a newsletter audience.",
    inputSchema: createAudienceInputSchema,
    outputSchema: audienceOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      audience: await client.audiences.create(stripIdempotencyKey(args), mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_update_audience",
    title: "Update Audience",
    description:
      "Update a newsletter audience. Show the user new confirmation or last-chance email wording before saving.",
    inputSchema: updateAudienceInputSchema,
    outputSchema: audienceOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, ...rest } = stripIdempotencyKey(args);
      return {
        audience: await client.audiences.update(id, rest, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_delete_audience",
    title: "Delete Audience",
    description:
      "Delete a newsletter audience and all its subscribers. Newsletters keep their history.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      await client.audiences.delete(args.id, mutationOptions(args));
      return { result: { ok: true, id: args.id } };
    },
  });

  defineTool({
    name: "shipmail_get_audience_feed",
    title: "Get Audience Feed",
    description:
      "Fetch an audience's Atom feed settings and URL. Anyone with the URL can read the feed.",
    inputSchema: audienceFeedInputSchema,
    outputSchema: audienceFeedOutputSchema,
    run: async ({ audience_id }) => ({
      feed: await client.audiences.feeds.get(audience_id),
    }),
  });

  defineTool({
    name: "shipmail_update_audience_feed",
    title: "Update Audience Feed",
    description: "Turn an audience's Atom feed on or off or change its settings.",
    inputSchema: updateAudienceFeedInputSchema,
    outputSchema: audienceFeedOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, ...rest } = stripIdempotencyKey(args);
      return {
        feed: await client.audiences.feeds.update(audience_id, rest, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_rotate_audience_feed",
    title: "Rotate Audience Feed URL",
    description:
      "Generate a new feed URL. The current URL redirects to it until the next rotation.",
    inputSchema: audienceFeedMutationInputSchema,
    outputSchema: audienceFeedOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      feed: await client.audiences.feeds.rotate(args.audience_id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_revoke_audience_feed",
    title: "Revoke Audience Feed URLs",
    description:
      "Disable every current and past feed URL now and return a new one. Readers must subscribe again.",
    inputSchema: audienceFeedMutationInputSchema,
    outputSchema: audienceFeedOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      feed: await client.audiences.feeds.revoke(args.audience_id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_list_audience_segments",
    title: "List Audience Segments",
    description:
      "List an audience's segments with their rules and current match counts. A segment's id is segment_id in a block's visibility.",
    inputSchema: listSegmentsInputSchema,
    outputSchema: segmentsOutputSchema,
    run: async ({ audience_id }) => ({
      data: (await client.audiences.segments.list(audience_id)).data,
    }),
  });

  defineTool({
    name: "shipmail_get_audience_segment",
    title: "Get Audience Segment",
    description: "Rules and current match count.",
    inputSchema: getSegmentInputSchema,
    outputSchema: segmentOutputSchema,
    run: async ({ audience_id, segment_id }) => ({
      segment: await client.audiences.segments.get(audience_id, segment_id),
    }),
  });

  defineTool({
    name: "shipmail_create_audience_segment",
    title: "Create Audience Segment",
    description:
      "Save a segment of rules. Sends nothing. Its id is a block visibility's segment_id.",
    inputSchema: createSegmentInputSchema,
    outputSchema: segmentOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, ...rest } = stripIdempotencyKey(args);
      return {
        segment: await client.audiences.segments.create(audience_id, rest, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_update_audience_segment",
    title: "Update Audience Segment",
    description:
      "Rename a segment or replace its rules. An unscheduled newsletter uses the new rules; a scheduled one keeps its readers.",
    inputSchema: updateSegmentInputSchema,
    outputSchema: segmentOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, segment_id, ...rest } = stripIdempotencyKey(args);
      return {
        segment: await client.audiences.segments.update(
          audience_id,
          segment_id,
          rest,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_delete_audience_segment",
    title: "Delete Audience Segment",
    description:
      "Delete a segment. Returns 409 while a newsletter sends to it. A draft with a block limited to it then fails preflight.",
    inputSchema: deleteSegmentInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      await client.audiences.segments.delete(
        args.audience_id,
        args.segment_id,
        mutationOptions(args),
      );
      return { result: { ok: true, id: args.segment_id } };
    },
  });
}
