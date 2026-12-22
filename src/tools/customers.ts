import {
  acknowledgmentOutputSchema,
  createCustomerInputSchema,
  customerFieldsOutputSchema,
  customerOutputSchema,
  customersOutputSchema,
  getByIdInputSchema,
  listCustomersInputSchema,
  serviceLevelsOutputSchema,
  updateCustomerInputSchema,
  upsertCustomerInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerCustomerTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_customers",
    title: "List Customers",
    description: "List customers. Filters combine.",
    inputSchema: listCustomersInputSchema,
    outputSchema: customersOutputSchema,
    run: async (args) => client.customers.list(args),
  });

  defineTool({
    name: "shipmail_get_customer",
    title: "Get Customer",
    description: "Fetch a customer, such as an inbox conversation's customer_id.",
    inputSchema: getByIdInputSchema,
    outputSchema: customerOutputSchema,
    run: async ({ id }) => ({
      customer: await client.customers.get(id),
    }),
  });

  defineTool({
    name: "shipmail_create_customer",
    title: "Create Customer",
    description:
      "Verified senders matching its addresses or domains get its reply time, notes and fields. An identifier another customer owns fails with identifier_conflict.",
    inputSchema: createCustomerInputSchema,
    outputSchema: customerOutputSchema,
    idempotentHint: false,
    run: async (args) => ({
      customer: await client.customers.create(stripIdempotencyKey(args), mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_update_customer",
    title: "Update Customer",
    description: "A new service_level_id moves its open conversations' reply clocks.",
    inputSchema: updateCustomerInputSchema,
    outputSchema: customerOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, ...params } = stripIdempotencyKey(args);
      return {
        customer: await client.customers.update(id, params, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_delete_customer",
    title: "Delete Customer",
    description:
      "Delete a customer. Its conversations fall back to the mailbox default reply time.",
    inputSchema: getByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.customers.remove(id);
      return { result: { ok: true, id } };
    },
  });

  defineTool({
    name: "shipmail_upsert_customer_by_external_id",
    title: "Upsert Customer by External ID",
    description:
      "Create or update a customer by source and external_id. Idempotent. An identifier another customer owns fails with identifier_conflict and that customer's ID.",
    inputSchema: upsertCustomerInputSchema,
    outputSchema: customerOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { source, external_id, ...params } = stripIdempotencyKey(args);
      return {
        customer: await client.customers.upsertByExternalId(
          source,
          external_id,
          params,
          mutationOptions(args),
        ),
      };
    },
  });

  defineTool({
    name: "shipmail_list_service_levels",
    title: "List Reply Times",
    description:
      "List reply times. Each promises a reply within reply_target_minutes, counted in business_hours when set.",
    outputSchema: serviceLevelsOutputSchema,
    run: async () => client.customers.listServiceLevels(),
  });

  defineTool({
    name: "shipmail_list_customer_fields",
    title: "List Customer Fields",
    description: "List customer custom fields.",
    outputSchema: customerFieldsOutputSchema,
    run: async () => client.customers.listFields(),
  });
}
