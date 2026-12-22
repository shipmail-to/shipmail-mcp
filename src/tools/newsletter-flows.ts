import {
  acknowledgmentOutputSchema,
  createNewsletterFlowEmailInputSchema,
  createNewsletterFlowInputSchema,
  createWelcomeStepInputSchema,
  deleteWelcomeStepInputSchema,
  getNewsletterFlowStatsInputSchema,
  getWelcomeSequenceInputSchema,
  listNewsletterFlowRunsInputSchema,
  listNewsletterFlowsInputSchema,
  newsletterFlowByIdInputSchema,
  newsletterFlowDetailSchema,
  newsletterFlowEmailSchema,
  newsletterFlowListOutputSchema,
  newsletterFlowMutationInputSchema,
  newsletterFlowRunListOutputSchema,
  newsletterFlowSchema,
  newsletterFlowStatsSchema,
  newsletterFlowVersionSchema,
  publishNewsletterFlowInputSchema,
  publishNewsletterFlowOutputSchema,
  saveNewsletterFlowDraftInputSchema,
  startNewsletterFlowRunsInputSchema,
  startNewsletterFlowRunsOutputSchema,
  stopNewsletterFlowRunInputSchema,
  updateNewsletterFlowEmailInputSchema,
  updateNewsletterFlowInputSchema,
  updateWelcomeSequenceInputSchema,
  updateWelcomeStepInputSchema,
  welcomeSequenceOutputSchema,
  welcomeStepOutputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerNewsletterFlowTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_newsletter_flows",
    title: "List Newsletter Flows",
    description: "List newsletter flows.",
    inputSchema: listNewsletterFlowsInputSchema,
    outputSchema: newsletterFlowListOutputSchema,
    run: async (args) => {
      return client.newsletterFlows.list(args);
    },
  });

  defineTool({
    name: "shipmail_create_newsletter_flow",
    title: "Create Newsletter Flow",
    description:
      "Create a flow, turned off, with its initial draft. Templates with emails need a newsletter sender.",
    inputSchema: createNewsletterFlowInputSchema,
    outputSchema: newsletterFlowDetailSchema,
    run: async (args) => {
      return client.newsletterFlows.create(stripIdempotencyKey(args), mutationOptions(args));
    },
  });

  defineTool({
    name: "shipmail_get_newsletter_flow",
    title: "Get Newsletter Flow",
    description: "Get a flow, its published version, draft revision and email update timestamps.",
    inputSchema: newsletterFlowByIdInputSchema,
    outputSchema: newsletterFlowDetailSchema,
    run: async (args) => {
      return client.newsletterFlows.get(args.id);
    },
  });

  defineTool({
    name: "shipmail_update_newsletter_flow",
    title: "Update Newsletter Flow",
    description: "Rename a flow or turn it on or off. Turning it on can send emails.",
    inputSchema: updateNewsletterFlowInputSchema,
    outputSchema: newsletterFlowSchema,
    run: async (args) => {
      const { id, ...body } = stripIdempotencyKey(args);
      return client.newsletterFlows.update(id, body, mutationOptions(args));
    },
  });

  defineTool({
    name: "shipmail_delete_newsletter_flow",
    title: "Delete Newsletter Flow",
    description: "Delete a flow and stop its active runs.",
    inputSchema: newsletterFlowByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    run: async (args) => {
      await client.newsletterFlows.delete(args.id);
      return { result: { ok: true, id: args.id } };
    },
  });

  defineTool({
    name: "shipmail_save_newsletter_flow_draft",
    title: "Save Newsletter Flow Draft",
    description:
      "Replace the whole draft graph at this revision. A set_field step with null clears the field. On draft_changed, reload the flow.",
    inputSchema: saveNewsletterFlowDraftInputSchema,
    outputSchema: newsletterFlowVersionSchema,
    run: async (args) => {
      const { id, ...body } = stripIdempotencyKey(args);
      return client.newsletterFlows.saveDraft(id, body, mutationOptions(args));
    },
  });

  defineTool({
    name: "shipmail_publish_newsletter_flow",
    title: "Publish Newsletter Flow",
    description:
      "Publish a draft revision with the email update timestamps from Get Newsletter Flow. Active runs keep their version unless move_runs is true and their path matches. Wait for legacy reader conversion before move_runs.",
    inputSchema: publishNewsletterFlowInputSchema,
    outputSchema: publishNewsletterFlowOutputSchema,
    run: async (args) => {
      const { id, ...body } = stripIdempotencyKey(args);
      return client.newsletterFlows.publish(id, body, mutationOptions(args));
    },
  });

  defineTool({
    name: "shipmail_resume_newsletter_flow",
    title: "Resume Newsletter Flow",
    description: "Clear a flow's health pause so runs continue when it is on.",
    inputSchema: newsletterFlowMutationInputSchema,
    outputSchema: newsletterFlowSchema,
    run: async (args) => {
      return client.newsletterFlows.resume(args.id, mutationOptions(args));
    },
  });

  defineTool({
    name: "shipmail_create_newsletter_flow_email",
    title: "Create Newsletter Flow Email",
    description:
      "Create a flow email. Use its newsletter_id in an email step and its updated_at when publishing.",
    inputSchema: createNewsletterFlowEmailInputSchema,
    outputSchema: newsletterFlowEmailSchema,
    run: async (args) => {
      const { id, ...body } = stripIdempotencyKey(args);
      return client.newsletterFlows.createEmail(id, body, mutationOptions(args));
    },
  });

  defineTool({
    name: "shipmail_update_newsletter_flow_email",
    title: "Update Newsletter Flow Email",
    description:
      "Edit a flow email, even in a running flow. Use the returned updated_at when publishing.",
    inputSchema: updateNewsletterFlowEmailInputSchema,
    outputSchema: newsletterFlowEmailSchema,
    run: async (args) => {
      const { id, newsletter_id, ...body } = stripIdempotencyKey(args);
      return client.newsletterFlows.updateEmail(id, newsletter_id, body, mutationOptions(args));
    },
  });

  defineTool({
    name: "shipmail_get_newsletter_flow_stats",
    title: "Get Newsletter Flow Stats",
    description: "Get step event counts for one published version and active run counts.",
    inputSchema: getNewsletterFlowStatsInputSchema,
    outputSchema: newsletterFlowStatsSchema,
    run: async (args) => {
      return client.newsletterFlows.stats(args.id, { version_id: args.version_id });
    },
  });

  defineTool({
    name: "shipmail_list_newsletter_flow_runs",
    title: "List Newsletter Flow Runs",
    description: "List a flow's runs.",
    inputSchema: listNewsletterFlowRunsInputSchema,
    outputSchema: newsletterFlowRunListOutputSchema,
    run: async (args) => {
      return client.newsletterFlows.listRuns(args.id, {
        state: args.state,
        subscriber_id: args.subscriber_id,
        limit: args.limit,
      });
    },
  });

  defineTool({
    name: "shipmail_start_newsletter_flow_runs",
    title: "Start Newsletter Flow Runs",
    description:
      "Start runs for up to 100 subscribers on a published flow that is on. One result per subscriber.",
    inputSchema: startNewsletterFlowRunsInputSchema,
    outputSchema: startNewsletterFlowRunsOutputSchema,
    run: async (args) => {
      const { id, ...body } = stripIdempotencyKey(args);
      return client.newsletterFlows.startRuns(id, body, mutationOptions(args));
    },
  });

  defineTool({
    name: "shipmail_stop_newsletter_flow_run",
    title: "Stop Newsletter Flow Run",
    description: "Stop one run.",
    inputSchema: stopNewsletterFlowRunInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    run: async (args) => {
      await client.newsletterFlows.stopRun(args.id, args.run_id);
      return { result: { ok: true, id: args.run_id } };
    },
  });

  defineTool({
    name: "shipmail_get_welcome_sequence",
    title: "Get Welcome Sequence",
    description:
      "Fetch an audience's welcome sequence: state, emails with waits and send counts, and readers in it.",
    inputSchema: getWelcomeSequenceInputSchema,
    outputSchema: welcomeSequenceOutputSchema,
    run: async ({ audience_id }) => ({
      welcome_sequence: await client.audiences.welcomeSequence.get(audience_id),
    }),
  });

  defineTool({
    name: "shipmail_update_welcome_sequence",
    title: "Turn Welcome Sequence On Or Off",
    description:
      "Turn an audience's welcome sequence on or off. At most 100 emails per audience per ten minutes. Turning on resumes a sequence paused on bounces or complaints.",
    inputSchema: updateWelcomeSequenceInputSchema,
    outputSchema: welcomeSequenceOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      welcome_sequence: await client.audiences.welcomeSequence.update(
        args.audience_id,
        { enabled: args.enabled },
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_create_welcome_step",
    title: "Add Welcome Email (Deprecated)",
    description:
      "Deprecated: use the newsletter flow tools. Add an email at the end of a welcome sequence. If the sequence is on, readers in it get it.",
    inputSchema: createWelcomeStepInputSchema,
    outputSchema: welcomeStepOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, ...rest } = stripIdempotencyKey(args);
      return {
        welcome_step: await client.audiences.welcomeSequence.createStep(
          audience_id,
          rest,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_update_welcome_step",
    title: "Update Welcome Email (Deprecated)",
    description:
      "Deprecated: use the newsletter flow tools. Change a welcome email; omitted fields, condition included, keep their value. Readers past it are not affected.",
    inputSchema: updateWelcomeStepInputSchema,
    outputSchema: welcomeStepOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, step_id, ...rest } = stripIdempotencyKey(args);
      return {
        welcome_step: await client.audiences.welcomeSequence.updateStep(
          audience_id,
          step_id,
          rest,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_delete_welcome_step",
    title: "Remove Welcome Email (Deprecated)",
    description:
      "Deprecated: use the newsletter flow tools. Remove a welcome email. A running sequence keeps at least one.",
    inputSchema: deleteWelcomeStepInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      await client.audiences.welcomeSequence.deleteStep(
        args.audience_id,
        args.step_id,
        mutationOptions(args),
      );
      return { result: { ok: true, id: args.step_id } };
    },
  });
}
