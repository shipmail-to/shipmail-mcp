import { type CreateMailboxParams } from "shipmail";

import {
  acknowledgmentOutputSchema,
  createMailboxImportInputSchema,
  createMailboxInputSchema,
  getByIdInputSchema,
  idempotentByIdInputSchema,
  importOutputSchema,
  importScopedInputSchema,
  importsOutputSchema,
  listMailboxesInputSchema,
  mailboxesOutputSchema,
  mailboxExportOutputSchema,
  mailboxExportScopedInputSchema,
  mailboxOutputSchema,
  restoreMailboxImportInputSchema,
  updateMailboxInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions } from "./idempotency.js";

export function registerMailboxLookupTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_mailboxes",
    title: "List Mailboxes",
    description: "List mailboxes.",
    inputSchema: listMailboxesInputSchema,
    outputSchema: mailboxesOutputSchema,
    run: async (args) => client.mailboxes.list(args),
  });

  defineTool({
    name: "shipmail_get_mailbox",
    title: "Get Mailbox",
    description: "Get a mailbox with auto-reply settings.",
    inputSchema: getByIdInputSchema,
    outputSchema: mailboxOutputSchema,
    run: async ({ id }) => ({
      mailbox: await client.mailboxes.get(id),
    }),
  });
}

export function registerMailboxTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_suspend_mailbox",
    title: "Suspend Mailbox",
    description: "Block login, sending, receiving and automations until resumed.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: mailboxOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      mailbox: await client.mailboxes.suspend(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_resume_mailbox",
    title: "Resume Mailbox",
    description: "Remove a manual suspension. Other holds stay.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: mailboxOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      mailbox: await client.mailboxes.resume(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_create_mailbox",
    title: "Create Mailbox",
    description:
      "With generate_password, the user sets a password in Shipmail > Mailboxes. With password, ask where they will save it, then give it once.",
    inputSchema: createMailboxInputSchema,
    outputSchema: mailboxOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const base = {
        domain_id: args.domain_id,
        address: args.address,
        ...(args.display_name === undefined ? {} : { display_name: args.display_name }),
      };
      let params: CreateMailboxParams;
      if (args.generate_password === true) {
        params = { ...base, generate_password: true };
      } else if (args.password !== undefined) {
        params = { ...base, password: args.password };
      } else {
        throw new Error("Mailbox password validation failed.");
      }

      return {
        mailbox: await client.mailboxes.create(params, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_create_mailbox_export",
    title: "Export Mailbox",
    description: "Start a ZIP export in the background.",
    inputSchema: idempotentByIdInputSchema,
    outputSchema: mailboxExportOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      export: await client.mailboxes.createExport(args.id, mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_get_mailbox_export",
    title: "Get Mailbox Export",
    description: "Read an export. Its download URL lasts five minutes.",
    inputSchema: mailboxExportScopedInputSchema,
    outputSchema: mailboxExportOutputSchema,
    run: async ({ id, export_id }) => ({
      export: await client.mailboxes.getExport(id, export_id),
    }),
  });

  defineTool({
    name: "shipmail_create_mailbox_import",
    title: "Import a Mailbox",
    description: "Start a background IMAP import. Outlook needs the dashboard's Microsoft sign-in.",
    inputSchema: createMailboxImportInputSchema,
    outputSchema: importOutputSchema,
    idempotentHint: false,
    run: async ({
      id,
      provider,
      email,
      password,
      host,
      port,
      range,
      include_spam,
      include_trash,
      keep_fetching,
    }) => ({
      import: await client.mailboxes.createImport(id, {
        source: {
          type: "imap",
          provider,
          email,
          password,
          ...(host !== undefined ? { host } : {}),
          ...(port !== undefined ? { port } : {}),
          ...(keep_fetching !== undefined ? { keep_fetching } : {}),
        },
        options: {
          ...(range !== undefined ? { range } : {}),
          ...(include_spam !== undefined ? { include_spam } : {}),
          ...(include_trash !== undefined ? { include_trash } : {}),
        },
      }),
    }),
  });

  defineTool({
    name: "shipmail_list_mailbox_imports",
    title: "List Mailbox Imports",
    description: "List a mailbox's imports.",
    inputSchema: getByIdInputSchema,
    outputSchema: importsOutputSchema,
    run: async ({ id }) => ({
      imports: await client.mailboxes.listImports(id),
    }),
  });

  defineTool({
    name: "shipmail_get_mailbox_import",
    title: "Get Mailbox Import",
    description: "Get an import with progress and folder report.",
    inputSchema: importScopedInputSchema,
    outputSchema: importOutputSchema,
    run: async ({ id, import_id }) => ({
      import: await client.mailboxes.getImport(id, import_id),
    }),
  });

  defineTool({
    name: "shipmail_cancel_mailbox_import",
    title: "Cancel Mailbox Import",
    description: "Cancel an import. Imported mail stays.",
    inputSchema: importScopedInputSchema,
    outputSchema: importOutputSchema,
    idempotentHint: true,
    run: async ({ id, import_id }) => ({
      import: await client.mailboxes.cancelImport(id, import_id),
    }),
  });

  defineTool({
    name: "shipmail_stop_import_sync",
    title: "Stop Fetching From an Import Source",
    description: "Stop fetching and delete the stored credential. Fetched mail stays.",
    inputSchema: importScopedInputSchema,
    outputSchema: importOutputSchema,
    idempotentHint: true,
    run: async ({ id, import_id }) => ({
      import: await client.mailboxes.stopImportSync(id, import_id),
    }),
  });

  defineTool({
    name: "shipmail_resume_mailbox_import",
    title: "Resume Mailbox Import",
    description: "Resume a stopped uploaded-file import.",
    inputSchema: importScopedInputSchema,
    outputSchema: importOutputSchema,
    idempotentHint: true,
    run: async ({ id, import_id }) => ({
      import: await client.mailboxes.resumeImport(id, import_id),
    }),
  });

  defineTool({
    name: "shipmail_restore_mailbox_import",
    title: "Restore Mailbox Import Source",
    description: "Attach staged replacement files to a cancelled or failed import and resume it.",
    inputSchema: restoreMailboxImportInputSchema,
    outputSchema: importOutputSchema,
    idempotentHint: true,
    run: async ({ id, import_id, file_ids }) => ({
      import: await client.mailboxes.restoreImport(id, import_id, { file_ids }),
    }),
  });

  defineTool({
    name: "shipmail_undo_mailbox_import",
    title: "Undo Mailbox Import",
    description: "Delete messages an import created. Older mail stays.",
    inputSchema: importScopedInputSchema,
    outputSchema: importOutputSchema,
    idempotentHint: true,
    run: async ({ id, import_id }) => ({
      import: await client.mailboxes.undoImport(id, import_id),
    }),
  });

  defineTool({
    name: "shipmail_update_mailbox",
    title: "Update Mailbox",
    description: "Update display name or API-agent security hold.",
    inputSchema: updateMailboxInputSchema,
    outputSchema: mailboxOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      mailbox: await client.mailboxes.update(
        args.id,
        {
          ...(args.display_name !== undefined ? { display_name: args.display_name } : {}),
          ...(args.agent_security_hold !== undefined
            ? { agent_security_hold: args.agent_security_hold }
            : {}),
        },
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_delete_mailbox",
    title: "Delete Mailbox",
    description: "Delete a mailbox. This is destructive.",
    inputSchema: getByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.mailboxes.delete(id);
      return { result: { ok: true, id } };
    },
  });
}
