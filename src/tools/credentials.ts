import {
  acknowledgmentOutputSchema,
  createdMailboxAppPasswordOutputSchema,
  createdSmtpCredentialOutputSchema,
  createMailboxAppPasswordInputSchema,
  createSmtpCredentialInputSchema,
  getByIdInputSchema,
  listSmtpCredentialsInputSchema,
  mailboxAppPasswordsOutputSchema,
  revokeMailboxAppPasswordInputSchema,
  revokeSmtpCredentialInputSchema,
  smtpCredentialsOutputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";

export function registerCredentialTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_mailbox_app_passwords",
    title: "List Mailbox App Passwords",
    description: "List app passwords, without secrets.",
    inputSchema: getByIdInputSchema,
    outputSchema: mailboxAppPasswordsOutputSchema,
    run: async ({ id }) => ({ app_passwords: await client.mailboxes.listAppPasswords(id) }),
  });

  defineTool({
    name: "shipmail_create_mailbox_app_password",
    title: "Create Mailbox App Password",
    description: "Create an app password. The secret is shown once.",
    inputSchema: createMailboxAppPasswordInputSchema,
    outputSchema: createdMailboxAppPasswordOutputSchema,
    idempotentHint: false,
    run: async (args) => ({
      app_password: await client.mailboxes.createAppPassword(args.id, {
        name: args.name,
        ...(args.expires_at !== undefined ? { expires_at: args.expires_at } : {}),
        ...(args.allowed_cidrs ? { allowed_cidrs: args.allowed_cidrs } : {}),
      }),
    }),
  });

  defineTool({
    name: "shipmail_revoke_mailbox_app_password",
    title: "Revoke Mailbox App Password",
    description: "Revoke an app password at once.",
    inputSchema: revokeMailboxAppPasswordInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id, app_password_id }) => {
      await client.mailboxes.revokeAppPassword(id, app_password_id);
      return { result: { ok: true, id: app_password_id } };
    },
  });

  defineTool({
    name: "shipmail_list_smtp_credentials",
    title: "List SMTP Credentials",
    description: "List active SMTP credentials, newest first. No passwords.",
    inputSchema: listSmtpCredentialsInputSchema,
    outputSchema: smtpCredentialsOutputSchema,
    run: async ({ from }) => ({
      smtp_credentials: await client.smtpCredentials.list(from ? { from } : undefined),
    }),
  });

  defineTool({
    name: "shipmail_create_smtp_credential",
    title: "Create SMTP Credential",
    description:
      "SMTP login for a transactional sender. At most 5 per sender. The password is shown once.",
    inputSchema: createSmtpCredentialInputSchema,
    outputSchema: createdSmtpCredentialOutputSchema,
    idempotentHint: false,
    run: async ({ from, name }) => ({
      smtp_credential: await client.smtpCredentials.create({ from, name }),
    }),
  });

  defineTool({
    name: "shipmail_revoke_smtp_credential",
    title: "Revoke SMTP Credential",
    description: "Revoke an SMTP credential at once.",
    inputSchema: revokeSmtpCredentialInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.smtpCredentials.revoke(id);
      return { result: { ok: true, id } };
    },
  });
}
