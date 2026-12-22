import {
  acknowledgmentOutputSchema,
  addSubscriberInputSchema,
  addSubscribersBatchInputSchema,
  confirmationResendOutputSchema,
  getSubscriberByEmailInputSchema,
  getSubscriberInputSchema,
  listSubscribersInputSchema,
  resendSubscriberConfirmationInputSchema,
  resubscribeSubscriberInputSchema,
  subscriberActionInputSchema,
  subscriberOutputSchema,
  subscriberResultOutputSchema,
  subscribersBatchOutputSchema,
  subscribersOutputSchema,
  unsubscribeSubscriberInputSchema,
  updateSubscriberInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerSubscriberTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_subscribers",
    title: "List Subscribers",
    description: "List an audience's subscribers.",
    inputSchema: listSubscribersInputSchema,
    outputSchema: subscribersOutputSchema,
    run: async ({ audience_id, ...query }) => client.audiences.subscribers.list(audience_id, query),
  });

  defineTool({
    name: "shipmail_get_subscriber",
    title: "Get Subscriber",
    description: "Fetch a subscriber.",
    inputSchema: getSubscriberInputSchema,
    outputSchema: subscriberOutputSchema,
    run: async ({ audience_id, subscriber_id }) => ({
      subscriber: await client.audiences.subscribers.get(audience_id, subscriber_id),
    }),
  });

  defineTool({
    name: "shipmail_get_subscriber_by_email",
    title: "Get Subscriber by Email",
    description: "Find a subscriber by email address.",
    inputSchema: getSubscriberByEmailInputSchema,
    outputSchema: subscriberOutputSchema,
    run: async ({ audience_id, email }) => ({
      subscriber: await client.audiences.subscribers.getByEmail(audience_id, email),
    }),
  });

  defineTool({
    name: "shipmail_add_subscriber",
    title: "Add Subscriber",
    description:
      "Add one subscriber (single opt-in). A suppressed or invalid address returns a skip outcome, not an error.",
    inputSchema: addSubscriberInputSchema,
    outputSchema: subscriberResultOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, ...rest } = stripIdempotencyKey(args);
      return client.audiences.subscribers.add(audience_id, rest, mutationOptions(args));
    },
  });

  defineTool({
    name: "shipmail_add_subscribers_batch",
    title: "Add Subscribers (batch)",
    description:
      "Add up to 1000 subscribers (single opt-in), one outcome per row. Before an import, run it with dry_run: true. Dry runs skip cap and quota checks. 10,000 addresses a day per organization.",
    inputSchema: addSubscribersBatchInputSchema,
    outputSchema: subscribersBatchOutputSchema,
    idempotentHint: true,
    run: async (args) =>
      client.audiences.subscribers.addBatch(
        args.audience_id,
        {
          subscribers: args.subscribers,
          ...(args.dry_run === undefined ? {} : { dry_run: args.dry_run }),
        },
        mutationOptions(args),
      ),
  });

  defineTool({
    name: "shipmail_update_subscriber",
    title: "Update Subscriber",
    description: "Update a subscriber's name or merge fields.",
    inputSchema: updateSubscriberInputSchema,
    outputSchema: subscriberOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, subscriber_id, ...rest } = stripIdempotencyKey(args);
      return {
        subscriber: await client.audiences.subscribers.update(
          audience_id,
          subscriber_id,
          rest,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_unsubscribe_subscriber",
    title: "Unsubscribe Subscriber",
    description: "Unsubscribe a subscriber.",
    inputSchema: unsubscribeSubscriberInputSchema,
    outputSchema: subscriberOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      subscriber: await client.audiences.subscribers.unsubscribe(
        args.audience_id,
        args.subscriber_id,
        args.scope ? { scope: args.scope } : undefined,
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_resubscribe_subscriber",
    title: "Resubscribe Subscriber",
    description:
      "Resubscribe a subscriber in this audience after renewed opt-in. This lifts an organization-wide opt-out and unsubscribes them from the other audiences they were in.",
    inputSchema: resubscribeSubscriberInputSchema,
    outputSchema: subscriberOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { audience_id, subscriber_id, consent_source } = stripIdempotencyKey(args);
      return {
        subscriber: await client.audiences.subscribers.resubscribe(
          audience_id,
          subscriber_id,
          { consent_source },
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_resend_subscriber_confirmation",
    title: "Resend Subscriber Confirmation",
    description:
      "Resend the double opt-in confirmation to an audience's pending subscribers. Each call emails real subscribers, 500 per call; remaining counts the rest. Only to signups under 30 days old, with under 3 resends and none in 24 hours. The new link lasts 7 days; the old one stops working.",
    inputSchema: resendSubscriberConfirmationInputSchema,
    outputSchema: confirmationResendOutputSchema,
    idempotentHint: false,
    run: async (args) => ({
      result: await client.audiences.subscribers.resendConfirmation(
        args.audience_id,
        args.subscriber_ids !== undefined ? { subscriber_ids: args.subscriber_ids } : {},
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_remove_subscriber",
    title: "Remove Subscriber",
    description: "Permanently delete a subscriber, without keeping opt-out history.",
    inputSchema: subscriberActionInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      await client.audiences.subscribers.remove(
        args.audience_id,
        args.subscriber_id,
        mutationOptions(args),
      );
      return { result: { ok: true, id: args.subscriber_id } };
    },
  });
}
