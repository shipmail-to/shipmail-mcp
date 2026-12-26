import { describe, expect, test } from "bun:test";

import {
  getAllowedMcpToolNames,
  MCP_CAPABILITIES,
  MCP_HOSTED_OAUTH_PERMISSION_GROUP_NAMES,
} from "../capabilities";

describe("MCP transport capability derivation", () => {
  test("offers raw staged uploads to local clients without exposing the hosted review card", () => {
    const hosted = getAllowedMcpToolNames(["messages:send"], "directApiKeyHttp");
    const stdio = getAllowedMcpToolNames(["messages:send"], "stdio");

    expect(hosted).toContain("shipmail_send_message");
    expect(hosted).toContain("shipmail_compose_message_with_file");
    expect(hosted).toContain("shipmail_prepare_staged_attachment_upload");
    expect(stdio).toContain("shipmail_send_message");
    expect(stdio).not.toContain("shipmail_compose_message_with_file");
    expect(stdio).toContain("shipmail_prepare_staged_attachment_upload");
  });

  test("offers prepared newsletter uploads without exposing the hosted file card to stdio", () => {
    const hosted = getAllowedMcpToolNames(["newsletters:write"], "directApiKeyHttp");
    const stdio = getAllowedMcpToolNames(["newsletters:write"], "stdio");

    expect(hosted).toContain("shipmail_upload_newsletter_asset_with_file");
    expect(hosted).toContain("shipmail_prepare_newsletter_asset_upload");
    expect(stdio).not.toContain("shipmail_upload_newsletter_asset_with_file");
    expect(stdio).toContain("shipmail_prepare_newsletter_asset_upload");
  });

  test("always exposes only the public tools without granted scopes", () => {
    expect([...getAllowedMcpToolNames([], "stdio")]).toEqual([
      "shipmail_status",
      "shipmail_search_docs",
      "shipmail_get_organization_access",
    ]);
  });

  test("offers mailbox password reset through the dedicated credential scope", () => {
    const credentialTools = getAllowedMcpToolNames(["mailbox_credentials:write"], "stdio");
    const mailboxTools = getAllowedMcpToolNames(["mailboxes:write"], "stdio");

    expect(credentialTools).toContain("shipmail_reset_mailbox_password");
    expect(mailboxTools).not.toContain("shipmail_reset_mailbox_password");
  });

  test("maps dedicated rule scopes to persistent least-privilege tools", () => {
    const read = getAllowedMcpToolNames(["mailbox_rules:read"], "hostedOAuth");
    const write = getAllowedMcpToolNames(["mailbox_rules:write"], "hostedOAuth");
    const organize = getAllowedMcpToolNames(["messages:write"], "hostedOAuth");

    expect(read).toContain("shipmail_list_mailbox_rules");
    expect(read).toContain("shipmail_get_mailbox_rule");
    expect(read).not.toContain("shipmail_create_mailbox_rule");
    expect(write).toContain("shipmail_create_mailbox_rule");
    expect(write).toContain("shipmail_update_mailbox_rule");
    expect(write).toContain("shipmail_delete_mailbox_rule");
    expect(write).not.toContain("shipmail_get_mailbox_rule");
    expect(write).not.toContain("shipmail_update_mailbox");
    expect(organize).toContain("shipmail_create_mailbox_folder");
    expect(organize).toContain("shipmail_update_mailbox_folder");
    expect(organize).toContain("shipmail_delete_mailbox_folder");
    expect(organize).not.toContain("shipmail_create_mailbox");
    expect(
      MCP_CAPABILITIES.find((capability) => capability.toolName === "shipmail_delete_mailbox_rule"),
    ).toMatchObject({
      permissionGroup: "mailbox_rules",
      effect: "destructive",
      duration: "persistent",
    });
    expect(
      MCP_CAPABILITIES.find(
        (capability) => capability.toolName === "shipmail_create_mailbox_folder",
      ),
    ).toMatchObject({
      permissionGroup: "mail_organize",
      requiredScope: "messages:write",
    });
  });

  test("lists permanent deletion only with its own scope", () => {
    const organize = getAllowedMcpToolNames(["messages:write"], "hostedOAuth");
    const remove = getAllowedMcpToolNames(["messages:delete"], "hostedOAuth");

    expect(organize).toContain("shipmail_move_inbox_message");
    expect(organize).not.toContain("shipmail_delete_inbox_message");
    expect(remove).toContain("shipmail_delete_inbox_message");
    expect(remove).not.toContain("shipmail_move_inbox_message");
    expect(
      MCP_CAPABILITIES.find(
        (capability) => capability.toolName === "shipmail_delete_inbox_message",
      ),
    ).toMatchObject({ permissionGroup: "mail_delete", effect: "destructive" });
  });

  test("marks irreversible feed lifecycle operations as destructive", () => {
    for (const toolName of ["shipmail_rotate_audience_feed", "shipmail_revoke_audience_feed"]) {
      expect(MCP_CAPABILITIES.find((capability) => capability.toolName === toolName)).toMatchObject(
        {
          effect: "destructive",
        },
      );
    }
  });

  test("classifies inbox attachment reads as read-only", () => {
    expect(
      MCP_CAPABILITIES.find(
        (capability) => capability.toolName === "shipmail_read_mailbox_inbox_attachment",
      ),
    ).toMatchObject({
      effect: "read",
      idempotency: "none",
      auditAction: null,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      },
    });
  });

  test("keeps security review separate from ordinary mail reads", () => {
    const reader = getAllowedMcpToolNames(["messages:read"], "hostedOAuth");
    const reviewer = getAllowedMcpToolNames(
      ["mailboxes:read", "messages:read", "threads:read", "messages:review"],
      "hostedOAuth",
    );
    expect(reader).not.toContain("shipmail_release_mailbox_inbox_message_security");
    expect(reviewer).toContain("shipmail_release_mailbox_inbox_message_security");
    expect(
      MCP_CAPABILITIES.find(
        (capability) => capability.toolName === "shipmail_release_mailbox_inbox_message_security",
      ),
    ).toMatchObject({
      requiredScope: "messages:review",
      permissionGroup: "security_review",
      effect: "destructive",
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    });
  });

  test("never publishes a write that changes, redirects or weakens existing state as harmless", () => {
    // Some clients skip their confirmation when destructiveHint and openWorldHint are both false.
    const hints = (toolName: string) => {
      const capability = MCP_CAPABILITIES.find((entry) => entry.toolName === toolName);
      return (
        capability && [capability.annotations.destructiveHint, capability.annotations.openWorldHint]
      );
    };
    const expected: ReadonlyArray<readonly [string, boolean, boolean]> = [
      ["shipmail_update_mailbox", true, false],
      ["shipmail_update_transactional_sender", true, false],
      ["shipmail_update_mailbox_delivery_routing", true, false],
      ["shipmail_reset_mailbox_password", true, false],
      ["shipmail_suspend_mailbox", true, false],
      ["shipmail_grant_member_mailbox_access", true, false],
      ["shipmail_create_mailbox_rule", true, true],
      ["shipmail_set_auto_reply", true, true],
      ["shipmail_resume_newsletter", true, true],
      ["shipmail_add_subscriber", true, true],
      ["shipmail_create_booking_page", false, true],
      ["shipmail_duplicate_booking_page", false, true],
      ["shipmail_create_mailbox_folder", false, false],
      ["shipmail_create_audience_segment", false, false],
    ];
    for (const [toolName, destructive, openWorld] of expected) {
      expect({ toolName, hints: hints(toolName) }).toEqual({
        toolName,
        hints: [destructive, openWorld],
      });
    }
  });

  test("derives hosted OAuth permission groups from the hosted tool catalog", () => {
    for (const group of MCP_HOSTED_OAUTH_PERMISSION_GROUP_NAMES) {
      expect(
        MCP_CAPABILITIES.some(
          (capability) => capability.permissionGroup === group && capability.transports.hostedOAuth,
        ),
      ).toBe(true);
    }
  });
});
