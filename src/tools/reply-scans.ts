import {
  createReplyScanInputSchema,
  getReplyScanInputSchema,
  listReplyScanResultsInputSchema,
  replyScanOutputSchema,
  replyScanResultsOutputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerReplyScanTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_create_reply_scan",
    title: "Create Historical Reply Scan",
    description: "Snapshot threads needing a reply in a window. Kept 30 days.",
    inputSchema: createReplyScanInputSchema,
    outputSchema: replyScanOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const params = stripIdempotencyKey(args);
      return {
        reply_scan: await client.replyScans.create(params, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_get_reply_scan",
    title: "Get Historical Reply Scan",
    description: "Get a reply scan.",
    inputSchema: getReplyScanInputSchema,
    outputSchema: replyScanOutputSchema,
    run: async ({ scan_id }) => ({
      reply_scan: await client.replyScans.get(scan_id),
    }),
  });

  defineTool({
    name: "shipmail_list_reply_scan_results",
    title: "List Historical Reply Scan Results",
    description: "Page a reply scan's candidates.",
    inputSchema: listReplyScanResultsInputSchema,
    outputSchema: replyScanResultsOutputSchema,
    run: async ({ scan_id, cursor, limit }) => ({
      reply_scan_results: await client.replyScans.listResults(scan_id, { cursor, limit }),
    }),
  });
}
