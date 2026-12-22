import {
  automationByIdInputSchema,
  automationOutputSchema,
  automationRunOutputSchema,
  automationsOutputSchema,
  automationTestOutputSchema,
  createAutomationInputSchema,
  runAutomationInputSchema,
  testAutomationInputSchema,
  updateAutomationInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerAutomationTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_automations",
    title: "List Automations",
    description: "List assistant automations within this key's mailbox limits.",
    outputSchema: automationsOutputSchema,
    run: () => client.automations.list(),
  });

  defineTool({
    name: "shipmail_get_automation",
    title: "Get Automation",
    description: "Fetch an assistant automation.",
    inputSchema: automationByIdInputSchema,
    outputSchema: automationOutputSchema,
    run: async ({ id }) => ({
      automation: await client.automations.get(id),
    }),
  });

  defineTool({
    name: "shipmail_create_automation",
    title: "Create Automation",
    description:
      "Create and activate an assistant automation from a definition the user reviewed. It runs until paused or disabled.",
    inputSchema: createAutomationInputSchema,
    outputSchema: automationOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      automation: await client.automations.create(stripIdempotencyKey(args), mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_update_automation",
    title: "Update Automation",
    description:
      "Change an automation's name, reviewed definition or status. A definition change activates a new version.",
    inputSchema: updateAutomationInputSchema,
    outputSchema: automationOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, idempotency_key: _key, ...params } = args;
      return {
        automation: await client.automations.update(id, params, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_run_automation",
    title: "Run Automation",
    description: "Queue one run of a manual automation.",
    inputSchema: runAutomationInputSchema,
    outputSchema: automationRunOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      automation_run: await client.automations.run(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_test_automation",
    title: "Test Automation on a Message",
    description:
      "Dry-run an automation on one stored inbox message. Nothing changes. Needs messages:read too. A semantic condition spends AI budget only when all others matched. 10 tests a minute per key.",
    inputSchema: testAutomationInputSchema,
    outputSchema: automationTestOutputSchema,
    run: async ({ id, mailbox_id, message_id }) => ({
      automation_test: await client.automations.test(id, { mailbox_id, message_id }),
    }),
  });
}
