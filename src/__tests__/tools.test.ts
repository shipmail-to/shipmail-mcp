import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { describe, expect, test } from "bun:test";
import { ShipmailClient } from "shipmail";

import { composeMessageWithFileInputSchema, sendMessageInputSchema } from "../schemas.js";
import { registerTools, type ToolRegistrationResult } from "../tools.js";

function setup(allowedTools?: ReadonlySet<string>): {
  server: McpServer;
  client: ShipmailClient;
  result: ToolRegistrationResult;
} {
  const client = new ShipmailClient({
    apiKey: "sk_test",
    baseUrl: "https://shipmail.to/api/v1",
    maxRetries: 0,
  });
  const server = new McpServer({ name: "test", version: "0.0.0" });
  const result = registerTools(server, client, allowedTools);
  return { server, client, result };
}

function schemaDescriptions(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(schemaDescriptions);
  }
  if (value === null || typeof value !== "object") {
    return [];
  }

  return [
    ...("description" in value && typeof value.description === "string" ? [value.description] : []),
    ...Object.values(value).flatMap(schemaDescriptions),
  ];
}

describe("registerTools", () => {
  test("publishes every tool title in its annotations", async () => {
    const { server } = setup();
    const client = new Client({ name: "test-client", version: "0.0.0" });
    const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      const listed = await client.listTools();
      expect(listed.tools.length).toBeGreaterThan(0);
      for (const tool of listed.tools) {
        expect(tool.title).toBeDefined();
        expect(tool.annotations?.title).toBe(tool.title);
      }
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });

  test("publishes capability metadata without cross-tool or model-behavior instructions", async () => {
    const { server } = setup();
    const client = new Client({ name: "test-client", version: "0.0.0" });
    const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      const { tools } = await client.listTools();
      expect(tools.length).toBeGreaterThan(0);
      for (const tool of tools) {
        expect(tool.description).not.toMatch(/shipmail_[a-z_]+/);
        expect(tool.description).not.toMatch(/\b(approval|untrusted)\b/i);
        expect(tool.description).not.toMatch(/treat as destructive/i);
      }
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });

  test("publishes factual thread identifiers in serialized output schemas", async () => {
    const { server } = setup();
    const client = new Client({ name: "test-client", version: "0.0.0" });
    const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      const { tools } = await client.listTools();
      const descriptions = tools.flatMap((tool) => schemaDescriptions(tool.outputSchema));
      const threadIdentifierDescription =
        "Deprecated mail-server thread ID. Unchanged and still supported; conversation_id is the stable identifier.";

      expect(descriptions).toContain(threadIdentifierDescription);
      expect(descriptions).not.toContain(
        "Deprecated mail-server thread ID. Unchanged and still supported; store conversation_id.",
      );
      expect(descriptions.join("\n")).not.toMatch(/store conversation_id/i);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });

  test("registers all known tools for introspection when no policy set is given", () => {
    const { result } = setup();
    expect(result.knownTools.length).toBeGreaterThan(0);
    expect(result.enabledTools).toEqual(result.knownTools);
  });

  test("includes all expected tool names", () => {
    const { result } = setup();
    const expected = [
      "shipmail_status",
      "shipmail_search_docs",
      "shipmail_get_organization",
      "shipmail_update_organization",
      "shipmail_get_organization_ai_settings",
      "shipmail_update_organization_ai_settings",
      "shipmail_list_domains",
      "shipmail_get_domain",
      "shipmail_get_domain_dns_records",
      "shipmail_get_domain_health",
      "shipmail_create_domain",
      "shipmail_update_domain",
      "shipmail_delete_domain",
      "shipmail_verify_domain",
      "shipmail_search_domains",
      "shipmail_list_transactional_domains",
      "shipmail_create_transactional_domain",
      "shipmail_get_transactional_domain",
      "shipmail_verify_transactional_domain",
      "shipmail_delete_transactional_domain",
      "shipmail_list_mailboxes",
      "shipmail_get_mailbox",
      "shipmail_list_mailbox_app_passwords",
      "shipmail_create_mailbox_app_password",
      "shipmail_revoke_mailbox_app_password",
      "shipmail_list_smtp_credentials",
      "shipmail_create_smtp_credential",
      "shipmail_revoke_smtp_credential",
      "shipmail_list_transactional_senders",
      "shipmail_create_transactional_sender",
      "shipmail_get_transactional_sender",
      "shipmail_update_transactional_sender",
      "shipmail_create_mailbox",
      "shipmail_update_mailbox",
      "shipmail_delete_mailbox",
      "shipmail_suspend_mailbox",
      "shipmail_resume_mailbox",
      "shipmail_create_mailbox_export",
      "shipmail_get_mailbox_export",
      "shipmail_list_mailbox_folders",
      "shipmail_create_mailbox_folder",
      "shipmail_update_mailbox_folder",
      "shipmail_delete_mailbox_folder",
      "shipmail_list_mailbox_rules",
      "shipmail_get_mailbox_rule",
      "shipmail_create_mailbox_rule",
      "shipmail_update_mailbox_rule",
      "shipmail_delete_mailbox_rule",
      "shipmail_list_mailbox_identities",
      "shipmail_list_mailbox_inbox_messages",
      "shipmail_get_mailbox_inbox_message",
      "shipmail_release_mailbox_inbox_message_security",
      "shipmail_read_mailbox_inbox_attachment",
      "shipmail_read_mailbox_inbox_message_raw",
      "shipmail_get_mailbox_inbox_thread",
      "shipmail_reply_to_inbox_message",
      "shipmail_reply_to_inbox_thread",
      "shipmail_update_inbox_message",
      "shipmail_move_inbox_message",
      "shipmail_delete_inbox_message",
      "shipmail_reset_mailbox_password",
      "shipmail_set_auto_reply",
      "shipmail_create_mailbox_import",
      "shipmail_list_mailbox_imports",
      "shipmail_get_mailbox_import",
      "shipmail_cancel_mailbox_import",
      "shipmail_resume_mailbox_import",
      "shipmail_restore_mailbox_import",
      "shipmail_undo_mailbox_import",
      "shipmail_inject_sandbox_inbound",
      "shipmail_list_messages",
      "shipmail_list_message_analytics",
      "shipmail_get_message",
      "shipmail_compose_message_with_file",
      "shipmail_prepare_staged_attachment_upload",
      "shipmail_send_message",
      "shipmail_list_scheduled_messages",
      "shipmail_get_scheduled_message",
      "shipmail_update_scheduled_message",
      "shipmail_cancel_scheduled_message",
      "shipmail_reply_to_message",
      "shipmail_list_threads",
      "shipmail_get_thread",
      "shipmail_reply_to_thread",
      "shipmail_list_members",
      "shipmail_get_member",
      "shipmail_list_member_invitations",
      "shipmail_invite_member",
      "shipmail_cancel_member_invitation",
      "shipmail_approve_member_invitation",
      "shipmail_reject_member_invitation",
      "shipmail_grant_member_mailbox_access",
      "shipmail_revoke_member_mailbox_access",
      "shipmail_list_webhooks",
      "shipmail_get_webhook",
      "shipmail_create_webhook",
      "shipmail_update_webhook",
      "shipmail_delete_webhook",
      "shipmail_rotate_webhook_secret",
      "shipmail_test_webhook",
      "shipmail_list_webhook_deliveries",
      "shipmail_list_event_queues",
      "shipmail_get_event_queue",
      "shipmail_create_event_queue",
      "shipmail_delete_event_queue",
      "shipmail_list_event_queue_events",
      "shipmail_ack_event_queue_events",
      "shipmail_list_suppressions",
      "shipmail_add_suppression",
      "shipmail_remove_suppression",
      "shipmail_remove_suppressions_batch",
      "shipmail_resubscribe_newsletter_opt_out",
      "shipmail_list_customers",
      "shipmail_get_customer",
      "shipmail_create_customer",
      "shipmail_update_customer",
      "shipmail_delete_customer",
      "shipmail_upsert_customer_by_external_id",
      "shipmail_list_service_levels",
      "shipmail_list_customer_fields",
      "shipmail_list_templates",
      "shipmail_get_template",
      "shipmail_create_template",
      "shipmail_update_template",
      "shipmail_delete_template",
      "shipmail_publish_template",
      "shipmail_preview_template",
      "shipmail_list_template_versions",
      "shipmail_get_template_version",
      "shipmail_restore_template_version",
      "shipmail_list_audiences",
      "shipmail_get_audience",
      "shipmail_create_audience",
      "shipmail_update_audience",
      "shipmail_delete_audience",
      "shipmail_get_audience_feed",
      "shipmail_update_audience_feed",
      "shipmail_rotate_audience_feed",
      "shipmail_revoke_audience_feed",
      "shipmail_list_subscribers",
      "shipmail_get_subscriber",
      "shipmail_get_subscriber_by_email",
      "shipmail_add_subscriber",
      "shipmail_add_subscribers_batch",
      "shipmail_update_subscriber",
      "shipmail_unsubscribe_subscriber",
      "shipmail_resubscribe_subscriber",
      "shipmail_resend_subscriber_confirmation",
      "shipmail_remove_subscriber",
      "shipmail_list_newsletter_domains",
      "shipmail_get_newsletter_domain",
      "shipmail_create_newsletter_domain",
      "shipmail_verify_newsletter_domain",
      "shipmail_delete_newsletter_domain",
      "shipmail_list_newsletter_sender_identities",
      "shipmail_get_newsletter_sender_identity",
      "shipmail_create_newsletter_sender_identity",
      "shipmail_update_newsletter_sender_identity",
      "shipmail_delete_newsletter_sender_identity",
      "shipmail_list_newsletter_assets",
      "shipmail_upload_newsletter_asset_with_file",
      "shipmail_prepare_newsletter_asset_upload",
      "shipmail_register_newsletter_asset",
      "shipmail_list_newsletters",
      "shipmail_get_newsletter",
      "shipmail_preview_newsletter",
      "shipmail_list_newsletter_recipients",
      "shipmail_get_newsletter_recipient_by_email",
      "shipmail_create_newsletter",
      "shipmail_create_newsletter_from_changelog",
      "shipmail_update_newsletter",
      "shipmail_run_newsletter_preflight",
      "shipmail_send_newsletter_test",
      "shipmail_schedule_newsletter",
      "shipmail_cancel_newsletter",
      "shipmail_resume_newsletter",
      "shipmail_send_newsletter_to_more",
      "shipmail_list_calendar_events",
      "shipmail_get_calendar_event",
      "shipmail_create_calendar_event",
      "shipmail_update_calendar_event",
      "shipmail_delete_calendar_event",
      "shipmail_respond_to_invitation",
      "shipmail_get_calendar_availability",
      "shipmail_get_booking_settings",
      "shipmail_update_booking_settings",
      "shipmail_list_booking_pages",
      "shipmail_get_booking_page",
      "shipmail_get_booking_page_slots",
      "shipmail_create_booking_page",
      "shipmail_update_booking_page",
      "shipmail_delete_booking_page",
      "shipmail_list_booking_links",
      "shipmail_get_booking_link",
      "shipmail_create_booking_link",
      "shipmail_update_booking_link",
      "shipmail_revoke_booking_link",
    ];
    for (const name of expected) {
      expect(result.knownTools).toContain(name);
    }
  });

  test("every registered tool name is namespaced with shipmail_", () => {
    const { result } = setup();
    for (const name of result.knownTools) {
      expect(name.startsWith("shipmail_")).toBe(true);
    }
  });

  test("filters tools to the effective policy set", () => {
    const { result } = setup(
      new Set(["shipmail_list_domains", "shipmail_get_thread", "shipmail_get_newsletter"]),
    );
    expect(result.enabledTools).toEqual([
      "shipmail_list_domains",
      "shipmail_get_thread",
      "shipmail_get_newsletter",
    ]);
    expect(result.knownTools.length).toBeGreaterThan(2);
  });

  test("throws when the effective policy names an unknown tool", () => {
    expect(() => setup(new Set(["bogus_tool"]))).toThrow(/Unknown Shipmail MCP tool/);
  });

  test("rejects bare tool names in the effective policy", () => {
    // Earlier versions used `send_message`; users (and shadow MCP servers) may
    // still refer to the bare names. Make sure they are now rejected so a stale
    // config fails loudly instead of silently registering nothing.
    expect(() => setup(new Set(["send_message"]))).toThrow(/Unknown Shipmail MCP tool/);
  });

  test("keeps base64 attachment bytes out of the send tool schema", () => {
    const shared = {
      mailbox_id: "mbx_123",
      to: ["person@example.com"],
      subject: "Invoice",
      text: "Attached",
    };
    expect(
      sendMessageInputSchema.safeParse({
        ...shared,
        staged_attachment_ids: ["sat_0123456789abcdefghjkmnpq"],
      }).success,
    ).toBe(true);
    expect(
      sendMessageInputSchema.safeParse({
        ...shared,
        attachments: [
          {
            filename: "invoice.pdf",
            content: "JVBERi0x",
            content_type: "application/pdf",
          },
        ],
      }).success,
    ).toBe(false);
  });

  test("declares the complete ChatGPT file input shape", () => {
    const parsed = composeMessageWithFileInputSchema.safeParse({
      mailbox_id: "mbx_123",
      to: ["person@example.com"],
      subject: "Invoice",
      text: "Attached",
      file: {
        download_url: "https://files.example.test/download",
        file_id: "file_123",
        mime_type: "application/pdf",
        file_name: "invoice.pdf",
      },
    });
    expect(parsed.success).toBe(true);
    expect(
      composeMessageWithFileInputSchema.safeParse({
        mailbox_id: "mbx_123",
        to: ["person@example.com"],
        subject: "Invoice",
        text: "Attached",
        file: { file_id: "file_123" },
      }).success,
    ).toBe(false);
  });
});
