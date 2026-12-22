import { type InviteMemberParams } from "shipmail";

import {
  acknowledgmentOutputSchema,
  getByIdInputSchema,
  invitationOutputSchema,
  invitationsOutputSchema,
  inviteMemberInputSchema,
  listMembersInputSchema,
  memberMailboxAccessInputSchema,
  memberOutputSchema,
  membersOutputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions } from "./idempotency.js";

const MEMBERS_WRITE_NOTE =
  "Needs the members:write permission, which is opt-in and never part of a default. It acts with the authority of the person who approved this connection or created the API key.";

export function registerMemberTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_members",
    title: "List Members",
    description:
      "List members and their mailbox access. Mailbox lists omit mailboxes this key cannot see.",
    inputSchema: listMembersInputSchema,
    outputSchema: membersOutputSchema,
    run: async (args) => client.members.list(args),
  });

  defineTool({
    name: "shipmail_get_member",
    title: "Get Member",
    description:
      "Fetch a member and their mailbox access. Mailbox lists omit mailboxes this key cannot see.",
    inputSchema: getByIdInputSchema,
    outputSchema: memberOutputSchema,
    run: async ({ id }) => ({
      member: await client.members.get(id),
    }),
  });

  defineTool({
    name: "shipmail_list_member_invitations",
    title: "List Member Invitations",
    description:
      "List pending invitations and work-address claims, newest first, expired claims included. Mailbox lists omit mailboxes this key cannot see.",
    outputSchema: invitationsOutputSchema,
    run: async () => client.members.listInvitations(),
  });

  defineTool({
    name: "shipmail_invite_member",
    title: "Invite Member",
    description: `Invite an admin or member by email; they create their own account. A work address is accepted through a personal or Google account, which creates a claim to review before approving. A work address without a mailbox returns code=invite_no_mailbox. "all" mailboxes needs an unrestricted credential that reads every mailbox. manage_only: an Admin with no mail access and no seat. ${MEMBERS_WRITE_NOTE}`,
    inputSchema: inviteMemberInputSchema,
    outputSchema: invitationOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const params: InviteMemberParams = {
        email: args.email,
        role: args.role,
        ...(args.mailbox_access === undefined ? {} : { mailbox_access: args.mailbox_access }),
        ...(args.mailbox_ids === undefined ? {} : { mailbox_ids: args.mailbox_ids }),
        ...(args.newsletter_role === undefined ? {} : { newsletter_role: args.newsletter_role }),
        ...(args.manage_only === undefined ? {} : { manage_only: args.manage_only }),
      };
      return { invitation: await client.members.invite(params, mutationOptions(args)) };
    },
  });

  defineTool({
    name: "shipmail_cancel_member_invitation",
    title: "Cancel Member Invitation",
    description: `Cancel an unclaimed invitation or remove an expired claim. ${MEMBERS_WRITE_NOTE}`,
    inputSchema: getByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.members.cancelInvitation(id);
      return { result: { ok: true, id } };
    },
  });

  for (const decision of ["approve", "reject"]) {
    const approve = decision === "approve";
    defineTool({
      name: approve ? "shipmail_approve_member_invitation" : "shipmail_reject_member_invitation",
      title: approve ? "Approve Member Invitation" : "Reject Member Invitation",
      description: approve
        ? `Approve a work-address claim and grant the invitation's role and access. Ask the person who knows the colleague to confirm that the claimant's sign-in address belongs to them. ${MEMBERS_WRITE_NOTE}`
        : `Reject a work-address claim and cancel the invitation. Send a new invitation if needed. ${MEMBERS_WRITE_NOTE}`,
      inputSchema: getByIdInputSchema,
      outputSchema: acknowledgmentOutputSchema,
      idempotentHint: false,
      run: async ({ id }) => {
        if (approve) await client.members.approveInvitation(id);
        else await client.members.rejectInvitation(id);
        return { result: { ok: true, id } };
      },
    });
  }

  defineTool({
    name: "shipmail_grant_member_mailbox_access",
    title: "Share Mailbox With Member",
    description: `Share one mailbox you read with a member who has selected mailbox access. Idempotent. ${MEMBERS_WRITE_NOTE}`,
    inputSchema: memberMailboxAccessInputSchema,
    outputSchema: memberOutputSchema,
    idempotentHint: true,
    run: async ({ id, mailbox_id }) => ({
      member: await client.members.grantMailboxAccess(id, mailbox_id),
    }),
  });

  defineTool({
    name: "shipmail_revoke_member_mailbox_access",
    title: "Unshare Mailbox From Member",
    description: `Stop sharing one mailbox with a member, revoking their credentials that reached only it. Idempotent. ${MEMBERS_WRITE_NOTE}`,
    inputSchema: memberMailboxAccessInputSchema,
    outputSchema: memberOutputSchema,
    idempotentHint: true,
    run: async ({ id, mailbox_id }) => ({
      member: await client.members.revokeMailboxAccess(id, mailbox_id),
    }),
  });
}
