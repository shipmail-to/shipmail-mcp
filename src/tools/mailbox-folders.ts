import { randomUUID } from "node:crypto";

import {
  assertCustomFoldersBelongToMailbox,
  assertExpectedPosition,
  findRuleOrThrow,
  insertRuleAt,
  loadMailboxRules,
  replaceRuleAt,
  saveMailboxRules,
  toMcpMailboxRule,
  withoutPositions,
  withPositions,
} from "../mailbox-rule-tools.js";
import {
  acknowledgmentOutputSchema,
  createMailboxFolderInputSchema,
  createMailboxRuleInputSchema,
  deleteMailboxFolderInputSchema,
  deleteMailboxRuleInputSchema,
  getByIdInputSchema,
  getMailboxRuleInputSchema,
  mailboxFolderOutputSchema,
  mailboxFoldersOutputSchema,
  mailboxIdentitiesOutputSchema,
  mailboxRuleOutputSchema,
  mailboxRulesOutputSchema,
  updateMailboxFolderInputSchema,
  updateMailboxRuleInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions } from "./idempotency.js";

export function registerMailboxFolderTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_mailbox_folders",
    title: "List Mailbox Folders",
    description: "List folders with unread counts and IDs.",
    inputSchema: getByIdInputSchema,
    outputSchema: mailboxFoldersOutputSchema,
    run: async ({ id }) => ({
      folders: await client.mailboxes.listFolders(id),
    }),
  });

  defineTool({
    name: "shipmail_list_mailbox_rules",
    title: "List Mailbox Rules",
    description: "List inbox rules and folders.",
    inputSchema: getByIdInputSchema,
    outputSchema: mailboxRulesOutputSchema,
    run: async ({ id }) => ({
      rules: await loadMailboxRules(client, id),
    }),
  });

  defineTool({
    name: "shipmail_get_mailbox_rule",
    title: "Get Mailbox Rule",
    description: "Get one inbox rule with its position.",
    inputSchema: getMailboxRuleInputSchema,
    outputSchema: mailboxRuleOutputSchema,
    run: async ({ id, rule_id }) => {
      const current = await loadMailboxRules(client, id);
      return { rule: toMcpMailboxRule(id, findRuleOrThrow(current.rules, rule_id)) };
    },
  });

  defineTool({
    name: "shipmail_create_mailbox_rule",
    title: "Create Mailbox Rule",
    description:
      "Create an inbox rule for future mail. Owner, Admin, or a Member with the only grant.",
    inputSchema: createMailboxRuleInputSchema,
    outputSchema: mailboxRuleOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const current = await loadMailboxRules(client, args.id);
      assertCustomFoldersBelongToMailbox(current.folders, args.actions);
      const nextRule = {
        id: randomUUID(),
        name: args.name,
        enabled: args.enabled,
        match_mode: args.match_mode,
        stop: args.stop,
        conditions: args.conditions,
        actions: args.actions,
      };
      const merged = withPositions(
        insertRuleAt(
          withoutPositions(current.rules),
          nextRule,
          args.position ?? current.rules.length,
        ),
      );
      const updated = await saveMailboxRules(client, args.id, merged, mutationOptions(args));
      const created = updated.rules.find((rule) => rule.id === nextRule.id);
      if (!created) {
        throw new Error("Created mailbox rule was not returned by the API.");
      }
      return { rule: toMcpMailboxRule(args.id, created) };
    },
  });

  defineTool({
    name: "shipmail_update_mailbox_rule",
    title: "Update Mailbox Rule",
    description:
      "Change an inbox rule: its name, conditions, actions, position, or whether it is on. Owner, Admin, or a Member with the only grant.",
    inputSchema: updateMailboxRuleInputSchema,
    outputSchema: mailboxRuleOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const current = await loadMailboxRules(client, args.id);
      const existing = findRuleOrThrow(current.rules, args.rule_id);
      assertExpectedPosition(existing, args.expected_position);
      const patched = {
        id: existing.id,
        name: args.name ?? existing.name,
        enabled: args.enabled ?? existing.enabled,
        match_mode: args.match_mode ?? existing.match_mode,
        stop: args.stop ?? existing.stop,
        conditions: args.conditions ?? existing.conditions,
        actions: args.actions ?? existing.actions,
      };
      assertCustomFoldersBelongToMailbox(current.folders, patched.actions);
      const remaining = withoutPositions(current.rules.filter((rule) => rule.id !== args.rule_id));
      const merged = withPositions(
        replaceRuleAt(remaining, patched, args.position ?? existing.position),
      );
      const updated = await saveMailboxRules(client, args.id, merged, mutationOptions(args));
      const saved = updated.rules.find((rule) => rule.id === args.rule_id);
      if (!saved) {
        throw new Error("Updated mailbox rule was not returned by the API.");
      }
      return { rule: toMcpMailboxRule(args.id, saved) };
    },
  });

  defineTool({
    name: "shipmail_delete_mailbox_rule",
    title: "Delete Mailbox Rule",
    description:
      "Delete an inbox rule so it no longer runs on future mail. Owner, Admin, or a Member with the only grant.",
    inputSchema: deleteMailboxRuleInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id, rule_id, expected_position }) => {
      const current = await loadMailboxRules(client, id);
      const existing = findRuleOrThrow(current.rules, rule_id);
      assertExpectedPosition(existing, expected_position);
      const merged = withPositions(
        withoutPositions(current.rules.filter((rule) => rule.id !== rule_id)),
      );
      await saveMailboxRules(client, id, merged, mutationOptions());
      return { result: { ok: true, id: rule_id } };
    },
  });

  defineTool({
    name: "shipmail_create_mailbox_folder",
    title: "Create Mailbox Folder",
    description: "Create a custom folder or subfolder.",
    inputSchema: createMailboxFolderInputSchema,
    outputSchema: mailboxFolderOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      folder: await client.mailboxes.createFolder(
        args.id,
        { name: args.name, parent_id: args.parent_id },
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_update_mailbox_folder",
    title: "Update Mailbox Folder",
    description: "Rename a custom folder. The ID stays.",
    inputSchema: updateMailboxFolderInputSchema,
    outputSchema: mailboxFolderOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      folder: await client.mailboxes.updateFolder(
        args.id,
        args.folder_id,
        { name: args.name },
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_delete_mailbox_folder",
    title: "Delete Mailbox Folder",
    description:
      "Also deletes its subfolders. A message filed only in this folder or its subfolders moves to Trash. Conflict while a rule or automation uses it.",
    inputSchema: deleteMailboxFolderInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id, folder_id }) => {
      await client.mailboxes.deleteFolder(id, folder_id);
      return { result: { ok: true, id: folder_id } };
    },
  });

  defineTool({
    name: "shipmail_list_mailbox_identities",
    title: "List Mailbox Identities",
    description: "List JMAP sending identities.",
    inputSchema: getByIdInputSchema,
    outputSchema: mailboxIdentitiesOutputSchema,
    run: async ({ id }) => ({
      identities: await client.mailboxes.listIdentities(id),
    }),
  });
}
