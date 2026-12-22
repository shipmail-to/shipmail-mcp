import {
  acknowledgmentOutputSchema,
  createTemplateInputSchema,
  idempotentTemplateByIdInputSchema,
  listTemplatesInputSchema,
  listTemplateVersionsInputSchema,
  previewTemplateInputSchema,
  renderedTemplateOutputSchema,
  restoreTemplateVersionInputSchema,
  templateByIdInputSchema,
  templateOutputSchema,
  templatesOutputSchema,
  templateVersionInputSchema,
  templateVersionOutputSchema,
  templateVersionsOutputSchema,
  updateTemplateInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerTemplateTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_templates",
    title: "List Templates",
    description: "List email templates. published_version is null until published.",
    inputSchema: listTemplatesInputSchema,
    outputSchema: templatesOutputSchema,
    run: async (args) =>
      client.templates.list(
        args.cursor === undefined
          ? { limit: args.limit }
          : { limit: args.limit, cursor: args.cursor },
      ),
  });

  defineTool({
    name: "shipmail_get_template",
    title: "Get Template",
    description: "A variable without a fallback must be passed on every send.",
    inputSchema: templateByIdInputSchema,
    outputSchema: templateOutputSchema,
    run: async ({ id }) => ({
      template: await client.templates.get(id),
    }),
  });

  defineTool({
    name: "shipmail_create_template",
    title: "Create Template",
    description:
      "Create an email template. Publish it before sending. Refused to a credential limited to some mailboxes, domains or audiences.",
    inputSchema: createTemplateInputSchema,
    outputSchema: templateOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      template: await client.templates.create(stripIdempotencyKey(args), mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_update_template",
    title: "Update Template",
    description:
      "Change a template's draft. Sends use the published version until you publish again. Refused to a credential limited to some mailboxes, domains or audiences.",
    inputSchema: updateTemplateInputSchema,
    outputSchema: templateOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, ...update } = stripIdempotencyKey(args);
      return {
        template: await client.templates.update(id, update, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_delete_template",
    title: "Delete Template",
    description:
      "Deletes all its versions. Sends that name it then fail. Refused to a credential limited to some mailboxes, domains or audiences.",
    inputSchema: templateByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.templates.delete(id);
      return { result: { ok: true, id } };
    },
  });

  defineTool({
    name: "shipmail_publish_template",
    title: "Publish Template",
    description:
      "Publish a template's draft as its next version. Sends without a pinned version use it. Refused to a credential limited to some mailboxes, domains or audiences.",
    inputSchema: idempotentTemplateByIdInputSchema,
    outputSchema: templateOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      template: await client.templates.publish(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_preview_template",
    title: "Preview Template",
    description:
      "Render a template's draft, or a version, with variables. Nothing is sent. A missing required variable fails with its keys.",
    inputSchema: previewTemplateInputSchema,
    outputSchema: renderedTemplateOutputSchema,
    run: async ({ id, variables, version }) => ({
      rendered_template: await client.templates.render(id, { variables, version }),
    }),
  });

  defineTool({
    name: "shipmail_list_template_versions",
    title: "List Template Versions",
    description: "List a template's published versions, newest first.",
    inputSchema: listTemplateVersionsInputSchema,
    outputSchema: templateVersionsOutputSchema,
    run: async (args) =>
      client.templates.listVersions(
        args.id,
        args.cursor === undefined
          ? { limit: args.limit }
          : { limit: args.limit, cursor: args.cursor },
      ),
  });

  defineTool({
    name: "shipmail_get_template_version",
    title: "Get Template Version",
    description: "Get one published template version.",
    inputSchema: templateVersionInputSchema,
    outputSchema: templateVersionOutputSchema,
    run: async ({ id, version }) => ({
      template_version: await client.templates.getVersion(id, version),
    }),
  });

  defineTool({
    name: "shipmail_restore_template_version",
    title: "Restore Template Version",
    description:
      "Copy a published version into the template's draft, replacing it. Publish to make sends use it. Refused to a credential limited to some mailboxes, domains or audiences.",
    inputSchema: restoreTemplateVersionInputSchema,
    outputSchema: templateOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      template: await client.templates.restoreVersion(args.id, args.version, mutationOptions(args)),
    }),
  });
}
