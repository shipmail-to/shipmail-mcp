import {
  ackEventQueueEventsInputSchema,
  acknowledgmentOutputSchema,
  createEventQueueInputSchema,
  createWebhookInputSchema,
  eventQueueAckOutputSchema,
  eventQueueEventsOutputSchema,
  eventQueueOutputSchema,
  eventQueuesOutputSchema,
  getByIdInputSchema,
  getWebhookDeliveryInputSchema,
  idempotentByIdInputSchema,
  listEventQueueEventsInputSchema,
  listEventQueuesInputSchema,
  listWebhookDeliveriesInputSchema,
  listWebhooksInputSchema,
  replayWebhookDeliveryInputSchema,
  updateWebhookInputSchema,
  webhookDeliveriesOutputSchema,
  webhookDeliveryDetailOutputSchema,
  webhookOutputSchema,
  webhookSecretOutputSchema,
  webhooksOutputSchema,
  webhookTestOutputSchema,
  webhookWithSecretOutputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerWebhookTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_webhooks",
    title: "List Webhooks",
    description: "List webhook endpoints.",
    inputSchema: listWebhooksInputSchema,
    outputSchema: webhooksOutputSchema,
    run: async (args) => client.webhooks.list(args),
  });

  defineTool({
    name: "shipmail_get_webhook",
    title: "Get Webhook",
    description: "Fetch a webhook endpoint.",
    inputSchema: getByIdInputSchema,
    outputSchema: webhookOutputSchema,
    run: async ({ id }) => ({
      webhook: await client.webhooks.get(id),
    }),
  });

  defineTool({
    name: "shipmail_create_webhook",
    title: "Create Webhook",
    description:
      "The signing secret is shown once. authorization and standard_webhooks_secret are write-only but appear in the conversation log.",
    inputSchema: createWebhookInputSchema,
    outputSchema: webhookWithSecretOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      webhook: await client.webhooks.create(stripIdempotencyKey(args), mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_update_webhook",
    title: "Update Webhook",
    description: "Update a webhook endpoint.",
    inputSchema: updateWebhookInputSchema,
    outputSchema: webhookOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const update: {
        url?: string;
        events?: typeof args.events;
        description?: string | null;
        active?: boolean;
        mailbox_ids?: string[] | null;
        domain_ids?: string[] | null;
        authorization?: string | null;
        standard_webhooks_secret?: string | null;
        include_reply_text?: boolean;
        authenticated_senders_only?: boolean;
        allowed_senders?: string[] | null;
      } = {};
      if (args.url !== undefined) update.url = args.url;
      if (args.events !== undefined) update.events = args.events;
      if (args.description !== undefined) update.description = args.description;
      if (args.active !== undefined) update.active = args.active;
      if (args.mailbox_ids !== undefined) update.mailbox_ids = args.mailbox_ids;
      if (args.domain_ids !== undefined) update.domain_ids = args.domain_ids;
      if (args.authorization !== undefined) update.authorization = args.authorization;
      if (args.standard_webhooks_secret !== undefined) {
        update.standard_webhooks_secret = args.standard_webhooks_secret;
      }
      if (args.include_reply_text !== undefined) {
        update.include_reply_text = args.include_reply_text;
      }
      if (args.authenticated_senders_only !== undefined) {
        update.authenticated_senders_only = args.authenticated_senders_only;
      }
      if (args.allowed_senders !== undefined) update.allowed_senders = args.allowed_senders;
      return {
        webhook: await client.webhooks.update(args.id, update, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_delete_webhook",
    title: "Delete Webhook",
    description: "Delete a webhook endpoint.",
    inputSchema: getByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.webhooks.delete(id);
      return { result: { ok: true, id } };
    },
  });

  defineTool({
    name: "shipmail_rotate_webhook_secret",
    title: "Rotate Webhook Secret",
    description:
      "Rotate a webhook signing secret, shown once. The old one verifies until previous_secret_expires_at.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: webhookSecretOutputSchema,
    idempotentHint: true,
    run: async (args) => client.webhooks.rotateSecret(args.id, mutationOptions(args)),
  });

  defineTool({
    name: "shipmail_test_webhook",
    title: "Test Webhook",
    description: "Queue a test event for a webhook endpoint.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: webhookTestOutputSchema,
    idempotentHint: true,
    run: async (args) => client.webhooks.test(args.id, mutationOptions(args)),
  });

  defineTool({
    name: "shipmail_list_webhook_deliveries",
    title: "List Webhook Deliveries",
    description: "List a webhook endpoint's delivery attempts.",
    inputSchema: listWebhookDeliveriesInputSchema,
    outputSchema: webhookDeliveriesOutputSchema,
    run: async (args) => {
      const params: {
        status?: string;
        event_type?: string;
        cursor?: string;
        limit: number;
      } = { limit: args.limit };
      if (args.status !== undefined) params.status = args.status;
      if (args.event_type !== undefined) params.event_type = args.event_type;
      if (args.cursor !== undefined) params.cursor = args.cursor;
      return client.webhooks.listDeliveries(args.id, params);
    },
  });

  defineTool({
    name: "shipmail_get_webhook_delivery",
    title: "Get Webhook Delivery",
    description: "Fetch one webhook delivery with its payload.",
    inputSchema: getWebhookDeliveryInputSchema,
    outputSchema: webhookDeliveryDetailOutputSchema,
    run: async (args) => ({
      webhook_delivery: await client.webhooks.getDelivery(args.id, args.delivery_id),
    }),
  });

  defineTool({
    name: "shipmail_replay_webhook_delivery",
    title: "Replay Webhook Delivery",
    description: "Queue a failed webhook delivery again.",
    inputSchema: replayWebhookDeliveryInputSchema,
    outputSchema: webhookDeliveryDetailOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      webhook_delivery: await client.webhooks.replayDelivery(
        args.id,
        args.delivery_id,
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_list_event_queues",
    title: "List Event Queues",
    description: "List event queues.",
    inputSchema: listEventQueuesInputSchema,
    outputSchema: eventQueuesOutputSchema,
    run: async (args) => client.eventQueues.list(args),
  });

  defineTool({
    name: "shipmail_get_event_queue",
    title: "Get Event Queue",
    description: "Fetch an event queue.",
    inputSchema: getByIdInputSchema,
    outputSchema: eventQueueOutputSchema,
    run: async ({ id }) => ({
      event_queue: await client.eventQueues.get(id),
    }),
  });

  defineTool({
    name: "shipmail_create_event_queue",
    title: "Create Event Queue",
    description:
      "Stores the chosen webhook events from now on for reading with the API key. Up to 10 per organization; cannot be edited.",
    inputSchema: createEventQueueInputSchema,
    outputSchema: eventQueueOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      event_queue: await client.eventQueues.create(
        stripIdempotencyKey(args),
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_delete_event_queue",
    title: "Delete Event Queue",
    description: "Delete an event queue and the events it holds.",
    inputSchema: getByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.eventQueues.delete(id);
      return { result: { ok: true, id } };
    },
  });

  defineTool({
    name: "shipmail_list_event_queue_events",
    title: "List Event Queue Events",
    description:
      "Oldest unacknowledged events. Acknowledge each event_id once handled; read again while has_more. At least once: skip handled event_id values. Kept 30 days.",
    inputSchema: listEventQueueEventsInputSchema,
    outputSchema: eventQueueEventsOutputSchema,
    run: async (args) =>
      client.eventQueues.listEvents(
        args.id,
        args.limit !== undefined ? { limit: args.limit } : undefined,
      ),
  });

  defineTool({
    name: "shipmail_ack_event_queue_events",
    title: "Acknowledge Event Queue Events",
    description: "Acknowledging deletes the events.",
    inputSchema: ackEventQueueEventsInputSchema,
    outputSchema: eventQueueAckOutputSchema,
    idempotentHint: true,
    run: async (args) => client.eventQueues.ack(args.id, args.event_ids),
  });
}
