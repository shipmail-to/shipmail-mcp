import { describe, expect, test } from "bun:test";

import {
  addSubscriberInputSchema,
  audienceFeedSchema,
  automationSchema,
  bookingPageSchema,
  createAutomationInputSchema,
  createBookingLinkInputSchema,
  createBookingPageInputSchema,
  createCalendarEventInputSchema,
  createDomainInputSchema,
  createInboxReplyDraftInputSchema,
  createMailboxFolderInputSchema,
  createMailboxInputSchema,
  createMailboxRuleInputSchema,
  createNewsletterDomainInputSchema,
  createNewsletterFromChangelogInputSchema,
  createNewsletterInputSchema,
  createWebhookInputSchema,
  domainVerificationSchema,
  getByIdInputSchema,
  idempotencyKeySchema,
  injectSandboxInboundInputSchema,
  listMailboxInboxMessagesInputSchema,
  listMessageAnalyticsInputSchema,
  listNewsletterRecipientsInputSchema,
  listWebhookDeliveriesInputSchema,
  mailboxFoldersSchema,
  mailboxIdentitiesSchema,
  mailboxRulesSchema,
  messageAnalyticsSchema,
  messageSchema,
  moveInboxMessageInputSchema,
  newsletterDomainSchema,
  newsletterFlowGraphSchema,
  newsletterRecipientSchema,
  newsletterSchema,
  paginationInputSchema,
  removeSuppressionInputSchema,
  replyToMessageInputSchema,
  resetPasswordInputSchema,
  scheduledMessageSchema,
  scheduleNewsletterInputSchema,
  sendMessageInputSchema,
  sendNewsletterTestInputSchema,
  suppressionEntrySchema,
  suppressionSchema,
  updateAudienceFeedInputSchema,
  updateAudienceInputSchema,
  updateAutomationInputSchema,
  updateBookingPageInputSchema,
  updateCalendarEventInputSchema,
  updateDomainInputSchema,
  updateInboxMessageInputSchema,
  updateInboxThreadAttentionInputSchema,
  updateMailboxDeliveryRoutingInputSchema,
  updateMailboxFolderInputSchema,
  updateMailboxInputSchema,
  updateMailboxRuleInputSchema,
  updateNewsletterInputSchema,
  updateScheduledMessageInputSchema,
  updateWebhookInputSchema,
  webhookSchema,
} from "../schemas.js";

describe("updateAudienceInputSchema email wording", () => {
  test("accepts wording per language and null to clear it", () => {
    const parsed = updateAudienceInputSchema.parse({
      id: "aud_123",
      confirmation_email_copy: {
        fr: { subject: "Confirmez votre inscription", message: "Un clic.\n\nEt c'est fait." },
      },
      last_chance_email_copy: null,
    });
    expect(parsed.confirmation_email_copy?.fr?.message).toBe("Un clic.\n\nEt c'est fait.");
    expect(parsed.last_chance_email_copy).toBeNull();
  });

  test("refuses an unknown language and a language without a message", () => {
    expect(
      updateAudienceInputSchema.safeParse({
        id: "aud_123",
        confirmation_email_copy: { de: { subject: "Hallo", message: "Bitte bestätigen." } },
      }).success,
    ).toBe(false);
    expect(
      updateAudienceInputSchema.safeParse({
        id: "aud_123",
        last_chance_email_copy: { en: { subject: "Still with us?" } },
      }).success,
    ).toBe(false);
  });
});

describe("updateAudienceInputSchema defaults", () => {
  test("accepts the tracking default and the last-chance choice", () => {
    const parsed = updateAudienceInputSchema.parse({
      id: "aud_123",
      track_engagement_default: true,
      cleanup_send_last_chance: false,
    });
    expect(parsed.track_engagement_default).toBe(true);
    expect(parsed.cleanup_send_last_chance).toBe(false);
    expect(
      updateAudienceInputSchema.safeParse({ id: "aud_123", cleanup_send_last_chance: "no" })
        .success,
    ).toBe(false);
  });
});

describe("updateAudienceInputSchema publishing defaults", () => {
  test("accepts the publishing defaults and clears the feed title link with null", () => {
    const parsed = updateAudienceInputSchema.parse({
      id: "aud_123",
      publish_target_default: "website",
      add_utm_tags_default: true,
      feed_entry_url_default: "https://example.com/blog",
    });
    expect(parsed.publish_target_default).toBe("website");
    expect(parsed.add_utm_tags_default).toBe(true);
    expect(parsed.feed_entry_url_default).toBe("https://example.com/blog");
    expect(
      updateAudienceInputSchema.parse({ id: "aud_123", feed_entry_url_default: null })
        .feed_entry_url_default,
    ).toBeNull();
    expect(
      updateAudienceInputSchema.safeParse({ id: "aud_123", publish_target_default: "everywhere" })
        .success,
    ).toBe(false);
    expect(
      updateAudienceInputSchema.safeParse({
        id: "aud_123",
        feed_entry_url_default: "mailto:hi@example.com",
      }).success,
    ).toBe(false);
  });
});

describe("messageSchema", () => {
  test("preserves tracked inbox rule disposition", () => {
    const message = messageSchema.parse({
      object: "message",
      id: "msg_123",
      mailbox_id: "mbx_456",
      thread_id: "thr_789",
      conversation_id: "thd_789",
      source_rfc_message_id: "<inbound@example.com>",
      delivered_rfc_message_id: null,
      client_reference: null,
      metadata: {},
      headers: [],
      subject: "Invoice",
      from_address: "sender@example.com",
      to_addresses: [{ address: "billing@example.com" }],
      cc_addresses: null,
      bcc_addresses: null,
      attachments: null,
      source: "inbound",
      mode: "live",
      status: "delivered",
      rule_disposition: {
        matched_rule_ids: ["rule_invoices", "rule_priority"],
        stop_rule_id: "rule_priority",
      },
      scheduled_at: null,
      created_at: "2026-07-27T10:00:00Z",
      updated_at: "2026-07-27T10:00:00Z",
    });

    expect(message.rule_disposition).toEqual({
      matched_rule_ids: ["rule_invoices", "rule_priority"],
      stop_rule_id: "rule_priority",
    });
  });
});

describe("calendar invitation language schemas", () => {
  test("accept supported create and update values and reject unsupported ones", () => {
    expect(
      createCalendarEventInputSchema.parse({
        mailbox: "hello@example.com",
        title: "Sync",
        start: "2026-08-07T08:30:00",
        invitation_language: "fr",
      }).invitation_language,
    ).toBe("fr");
    expect(
      updateCalendarEventInputSchema.parse({
        id: "evt_1",
        mailbox: "hello@example.com",
        invitation_language: "es",
      }).invitation_language,
    ).toBe("es");
    expect(() =>
      updateCalendarEventInputSchema.parse({
        id: "evt_1",
        mailbox: "hello@example.com",
        invitation_language: "de",
      }),
    ).toThrow();
  });

  test("validates retry keys, revisions, and invitation delivery defaults", () => {
    const created = createCalendarEventInputSchema.parse({
      mailbox: "hello@example.com",
      title: "Sync",
      start: "2026-08-07T08:30:00",
      operation_key: "calendar-create:0001",
    });
    expect(created.send_invitations).toBe(true);

    const updated = updateCalendarEventInputSchema.parse({
      id: "evt_1",
      mailbox: "hello@example.com",
      operation_key: "calendar-update:0001",
      expected_revision: "a".repeat(64),
    });
    expect(updated.send_guest_updates).toBe(true);

    expect(() =>
      createCalendarEventInputSchema.parse({
        mailbox: "hello@example.com",
        title: "Sync",
        start: "2026-08-07T08:30:00",
        operation_key: "contains spaces",
      }),
    ).toThrow();
    expect(() =>
      updateCalendarEventInputSchema.parse({
        id: "evt_1",
        mailbox: "hello@example.com",
        expected_revision: "A".repeat(64),
      }),
    ).toThrow();
  });
});

describe("messageAnalyticsSchema", () => {
  test("accepts sender addresses a strict email check would reject", () => {
    const row = {
      object: "message_analytics",
      id: "msg_1",
      mailbox_id: "mbx_1",
      thread_id: null,
      conversation_id: null,
      client_reference: null,
      direction: "inbound",
      contact_addresses: ['"customer name"@example.com', "josé@exemple.fr", "user@bücher.de"],
      recipient_count: 1,
      attachment_count: 0,
      source: "inbound",
      mode: "live",
      status: "delivered",
      scheduled_at: null,
      created_at: "2026-10-17T00:00:00.000Z",
      updated_at: "2026-10-17T00:00:00.000Z",
    };
    expect(messageAnalyticsSchema.safeParse(row).success).toBe(true);
  });
});

describe("listMessageAnalyticsInputSchema", () => {
  test("accepts a realistically sized signed v2 analytics cursor", () => {
    const body = Buffer.from(
      JSON.stringify({
        version: "2",
        api_key_id: "key_01K1B7M3W1Q2R3S4T5U6V7W8X9",
        access_scope: "x".repeat(43),
        organization_id: "org_01K1B7M3W1Q2R3S4T5U6V7W8X9",
        mode: "live",
        updated_after: "2026-07-01T00:00:00.000Z",
        updated_before: "2026-07-29T12:00:00.000Z",
        position_at: "2026-07-28T09:00:05.123456",
        id: `msg_${"a".repeat(96)}`,
      }),
    ).toString("base64url");
    const cursor = `${body}.${"s".repeat(43)}`;

    expect(cursor.length).toBeGreaterThan(512);
    expect(listMessageAnalyticsInputSchema.parse({ cursor }).cursor).toBe(cursor);
  });

  test("accepts ISO timestamps with non-UTC offsets", () => {
    const input = listMessageAnalyticsInputSchema.parse({
      updated_after: "2026-07-28T09:00:00+01:00",
      updated_before: "2026-07-29T09:00:00+01:00",
    });

    expect(input.updated_after).toBe("2026-07-28T09:00:00+01:00");
    expect(input.updated_before).toBe("2026-07-29T09:00:00+01:00");
  });

  test("rejects inverted timestamp windows with offsets", () => {
    expect(() =>
      listMessageAnalyticsInputSchema.parse({
        updated_after: "2026-07-29T09:00:00+01:00",
        updated_before: "2026-07-28T09:00:00+01:00",
      }),
    ).toThrow();
  });
});

describe("booking link schemas", () => {
  const base = {
    name: "Call with Sam",
    mailbox: "hello@example.com",
    duration_minutes: 30,
    timezone: "Europe/Lisbon",
    offered_ranges: [{ start: "2026-11-02T09:00:00.000Z", end: "2026-11-02T12:00:00.000Z" }],
  };

  test("accept an unlimited max_bookings and refuse zero", () => {
    expect(createBookingLinkInputSchema.parse({ ...base, max_bookings: null }).max_bookings).toBe(
      null,
    );
    expect(createBookingLinkInputSchema.safeParse({ ...base, max_bookings: 0 }).success).toBe(
      false,
    );
  });

  test("refuse an empty offered_ranges list", () => {
    expect(createBookingLinkInputSchema.safeParse({ ...base, offered_ranges: [] }).success).toBe(
      false,
    );
  });
});

describe("booking page schemas", () => {
  test("accept conferencing providers and null clearing", () => {
    const page = bookingPageSchema.parse({
      object: "booking_page",
      id: "bkp_1",
      mailbox: "hello@example.com",
      slug: "intro",
      url: "https://shipmail.to/book/example.com/intro",
      name: "Intro",
      description: null,
      duration_minutes: 30,
      availability_days: [1, 2, 3, 4, 5],
      window_start_minutes: 540,
      window_end_minutes: 1020,
      timezone: "America/New_York",
      lock_timezone: false,
      buffer_minutes: 0,
      minimum_notice_minutes: 0,
      max_advance_days: 30,
      last_bookable_date: "2027-01-05",
      redirect_url: "https://example.com/thanks",
      conferencing_provider: "zoom",
      zoom_cloud_recording: true,
      zoom_meeting_summary: false,
      active: true,
      additional_attendees: [],
      notify_host: true,
      require_email_verification: false,
      questions: [{ id: "q_company", label: "Company", type: "text", required: false }],
      duration_options: [],
      weekly_hours: [{ day: 1, start_minutes: 540, end_minutes: 1020 }],
      date_overrides: [],
      max_bookings_per_day: null,
      max_bookings_per_week: null,
      reminder_minutes_before: null,
      reminders_minutes_before: [],
      follow_up_minutes_after: null,
      follow_up_message: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    });
    const { reminders_minutes_before: _offsets, ...legacyPage } = page;
    expect(bookingPageSchema.parse({ ...legacyPage, reminder_minutes_before: 60 })).toMatchObject({
      reminder_minutes_before: 60,
    });
    expect(
      bookingPageSchema.parse({
        ...legacyPage,
        reminder_minutes_before: 20,
        reminders_minutes_before: [20],
      }),
    ).toMatchObject({ reminder_minutes_before: 20, reminders_minutes_before: [20] });
    expect(
      bookingPageSchema.parse({
        ...legacyPage,
        reminder_minutes_before: null,
        reminders_minutes_before: [20],
      }),
    ).toMatchObject({ reminder_minutes_before: null, reminders_minutes_before: [20] });
    expect(page.conferencing_provider).toBe("zoom");
    expect(page.zoom_cloud_recording).toBe(true);
    expect(page.zoom_meeting_summary).toBe(false);
    expect(page.questions[0]?.id).toBe("q_company");
    expect(
      createBookingPageInputSchema.parse({
        name: "Intro",
        mailbox: "hello@example.com",
        slug: "intro",
        duration_minutes: 30,
        availability_days: [1, 2, 3, 4, 5],
        window_start_minutes: 540,
        window_end_minutes: 1020,
        timezone: "America/New_York",
        conferencing_provider: "google_meet",
      }).conferencing_provider,
    ).toBe("google_meet");
    expect(
      updateBookingPageInputSchema.parse({
        id: "bkp_1",
        conferencing_provider: null,
      }).conferencing_provider,
    ).toBeNull();
    expect(() =>
      updateBookingPageInputSchema.parse({
        id: "bkp_1",
        conferencing_provider: "teams",
      }),
    ).toThrow();
  });

  test("accept questions without ids and refuse bad ones", () => {
    const parsed = updateBookingPageInputSchema.parse({
      id: "bkp_1",
      notify_host: false,
      require_email_verification: true,
      questions: [{ label: "Company", type: "text" }],
    });
    expect(parsed.questions).toEqual([{ label: "Company", type: "text" }]);
    expect(parsed.notify_host).toBe(false);
    expect(parsed.require_email_verification).toBe(true);
    for (const question of [
      { label: "Age", type: "number" },
      { label: "", type: "text" },
      { id: "has space", label: "Company", type: "text" },
    ]) {
      expect(
        updateBookingPageInputSchema.safeParse({ id: "bkp_1", questions: [question] }).success,
      ).toBe(false);
    }
    const tooMany = Array.from({ length: 11 }, (_, index) => ({
      label: `Question ${index}`,
      type: "text",
    }));
    expect(
      updateBookingPageInputSchema.safeParse({ id: "bkp_1", questions: tooMany }).success,
    ).toBe(false);
  });
});

describe("booking page scheduling schemas", () => {
  test("create accepts weekly hours without the legacy window", () => {
    const parsed = createBookingPageInputSchema.parse({
      name: "Consult",
      mailbox: "hello@example.com",
      slug: "consult",
      duration_minutes: 30,
      duration_options: [15, 30, 60],
      timezone: "Europe/Lisbon",
      weekly_hours: [
        { day: 1, start_minutes: 540, end_minutes: 720 },
        { day: 1, start_minutes: 780, end_minutes: 1020 },
      ],
      date_overrides: [{ start_date: "2026-12-24", end_date: "2026-12-26", intervals: [] }],
      max_bookings_per_day: 4,
      reminder_minutes_before: 1440,
      follow_up_minutes_after: 60,
      follow_up_message: "Thanks for your time.",
    });
    expect(parsed.weekly_hours).toHaveLength(2);
    expect(parsed.availability_days).toBeUndefined();
  });

  test("update turns limits and emails off with null", () => {
    const parsed = updateBookingPageInputSchema.parse({
      id: "bkp_1",
      max_bookings_per_week: null,
      reminder_minutes_before: null,
      follow_up_minutes_after: null,
      follow_up_message: null,
    });
    expect(parsed.reminder_minutes_before).toBeNull();
  });

  test("refuses values outside the contract", () => {
    for (const patch of [
      { reminder_minutes_before: 30 },
      { follow_up_minutes_after: 120 },
      { max_bookings_per_day: 0 },
      { max_bookings_per_week: 101 },
      { duration_options: [15, 30, 45, 60, 90, 120, 180] },
      { duration_options: [4] },
      { weekly_hours: [{ day: 7, start_minutes: 540, end_minutes: 600 }] },
      { weekly_hours: [{ day: 1, start_minutes: 540, end_minutes: 1441 }] },
      { date_overrides: [{ start_date: "24/12/2026", end_date: "2026-12-26", intervals: [] }] },
      { follow_up_message: "x".repeat(2001) },
    ]) {
      expect(updateBookingPageInputSchema.safeParse({ id: "bkp_1", ...patch }).success).toBe(false);
    }
  });
});

describe("automation schemas", () => {
  const definition = {
    trigger: { type: "scheduled" as const, cron: "0 8 * * *", time_zone: "Europe/Lisbon" },
    conditions: [],
    actions: [
      {
        type: "generate_mail_report" as const,
        metric: "received" as const,
        lookback_minutes: 1_440,
      },
    ],
    mode: "draft" as const,
    scope: { mailbox_ids: ["mbx_1", "mbx_2", "mbx_3"], calendar_addresses: [] },
  };

  test("accepts a reviewed multi-mailbox daily brief and status updates", () => {
    expect(
      createAutomationInputSchema.parse({ name: "Daily brief", definition }).definition.scope
        .mailbox_ids,
    ).toHaveLength(3);
    expect(updateAutomationInputSchema.parse({ id: "aaut_1", status: "paused" }).status).toBe(
      "paused",
    );
  });

  test("rejects unsafe send mode and accepts degraded run summaries", () => {
    expect(() =>
      createAutomationInputSchema.parse({
        name: "Unsafe",
        definition: {
          ...definition,
          trigger: { type: "manual", mailbox_ids: ["mbx_1"] },
          mode: "send",
        },
      }),
    ).toThrow();
    expect(
      automationSchema.parse({
        object: "automation",
        id: "aaut_1",
        name: "Daily brief",
        status: "active",
        version_id: "aav_1",
        version: 1,
        definition,
        last_run: {
          object: "automation_run",
          id: "aar_1",
          status: "degraded",
          error_code: null,
          created_at: "2026-08-02T08:00:00.000Z",
        },
        next_run_at: null,
        runnable: false,
        blocked_reasons: ["models_disabled"],
        send_degraded_reasons: [],
        created_at: "2026-08-02T00:00:00.000Z",
        updated_at: "2026-08-02T08:00:00.000Z",
      }).last_run?.status,
    ).toBe("degraded");
  });
});

describe("idSchema (via getByIdInputSchema)", () => {
  test("accepts valid prefixed id", () => {
    expect(getByIdInputSchema.parse({ id: "mbx_abc123def456" }).id).toBe("mbx_abc123def456");
  });

  test("rejects empty id", () => {
    expect(() => getByIdInputSchema.parse({ id: "" })).toThrow();
  });

  test("rejects path traversal characters", () => {
    expect(() => getByIdInputSchema.parse({ id: "../suppressions/victim@x.com" })).toThrow();
  });

  test("accepts ids up to 100 chars (matches server resourceIdSchema)", () => {
    expect(() => getByIdInputSchema.parse({ id: "a".repeat(100) })).not.toThrow();
  });

  test("rejects ids longer than 100 chars", () => {
    expect(() => getByIdInputSchema.parse({ id: "a".repeat(101) })).toThrow();
  });

  test("rejects whitespace and control chars", () => {
    expect(() => getByIdInputSchema.parse({ id: "abc def" })).toThrow();
    expect(() => getByIdInputSchema.parse({ id: "abc\x00def" })).toThrow();
  });
});

describe("mailbox rule schemas", () => {
  test("accepts deterministic nested rules", () => {
    const rules = mailboxRulesSchema.parse({
      object: "mailbox_rules",
      mailbox_id: "mbx_123",
      address: "hello@example.com",
      rules: [
        {
          id: "550e8400-e29b-41d4-a716-446655440000",
          name: "Invoices",
          enabled: true,
          position: 0,
          match_mode: "all",
          stop: true,
          conditions: [
            {
              type: "group",
              match_mode: "any",
              conditions: [
                { type: "subject_contains", value: "invoice" },
                { type: "has_attachment" },
              ],
            },
          ],
          actions: [{ type: "move", target: { kind: "custom", folder_id: "fld_billing" } }],
        },
      ],
      folders: [
        {
          id: "fld_billing",
          name: "Billing",
          parent_id: null,
          role: null,
          kind: "custom",
        },
      ],
    });
    expect(rules.rules[0]?.name).toBe("Invoices");
  });

  test("accepts webhook actions and rejects removed AI actions", () => {
    const base = {
      id: "mbx_123",
      name: "Attachments",
      conditions: [{ type: "has_attachment" as const }],
      actions: [{ type: "send_webhook" as const }],
    };
    expect(createMailboxRuleInputSchema.parse(base).actions).toEqual([{ type: "send_webhook" }]);
    expect(() =>
      createMailboxRuleInputSchema.parse({
        ...base,
        actions: [{ type: "ai_draft_reply" }],
      }),
    ).toThrow();
    expect(() =>
      createMailboxRuleInputSchema.parse({
        ...base,
        actions: [{ type: "send_webhook", url: "https://example.com" }],
      }),
    ).toThrow();
  });

  test("accepts a forward action with a forwarding ID and rejects a malformed one", () => {
    const base = {
      id: "mbx_123",
      name: "Bills to the accountant",
      conditions: [{ type: "from_is" as const, value: "billing@vendor.com" }],
    };
    const forward = { type: "forward" as const, forwarding_id: "fwd_0123456789abcdefghjkmnpq" };
    expect(createMailboxRuleInputSchema.parse({ ...base, actions: [forward] }).actions).toEqual([
      forward,
    ]);
    expect(() =>
      createMailboxRuleInputSchema.parse({
        ...base,
        actions: [{ type: "forward", forwarding_id: "owner@example.com" }],
      }),
    ).toThrow();
  });

  test("accepts assign actions with a member ID", () => {
    const action = { type: "assign", member_id: "mem_agent" } as const;
    const parsed = createMailboxRuleInputSchema.parse({
      id: "mbx_123",
      name: "Assign attachments",
      conditions: [{ type: "has_attachment" }],
      actions: [action],
    });
    expect(parsed.actions).toEqual([action]);
  });

  test("accepts one of each action type in a rule", () => {
    expect(
      createMailboxRuleInputSchema.parse({
        id: "mbx_123",
        name: "Every action",
        conditions: [{ type: "has_attachment" }],
        actions: [
          { type: "move", target: { kind: "system", role: "archive" } },
          { type: "mark_read" },
          { type: "star" },
          { type: "send_webhook" },
          { type: "forward", forwarding_id: "fwd_0123456789abcdefghijklmn" },
        ],
      }).actions,
    ).toHaveLength(5);
  });

  test("enforces the API limit of five actions per rule", () => {
    expect(() =>
      createMailboxRuleInputSchema.parse({
        id: "mbx_123",
        name: "Too many actions",
        conditions: [{ type: "has_attachment" }],
        actions: [
          { type: "mark_read" },
          { type: "star" },
          { type: "send_webhook" },
          { type: "move", target: { kind: "system", role: "archive" } },
          { type: "move", target: { kind: "system", role: "trash" } },
          { type: "move", target: { kind: "system", role: "inbox" } },
        ],
      }),
    ).toThrow();
  });

  test("requires at least one field when updating a rule", () => {
    expect(() =>
      updateMailboxRuleInputSchema.parse({
        id: "mbx_123",
        rule_id: "550e8400-e29b-41d4-a716-446655440000",
      }),
    ).toThrow();
    expect(
      updateMailboxRuleInputSchema.parse({
        id: "mbx_123",
        rule_id: "550e8400-e29b-41d4-a716-446655440000",
        enabled: false,
      }).enabled,
    ).toBe(false);
  });
});

describe("idempotencyKeySchema", () => {
  test("accepts uuid-like keys", () => {
    expect(idempotencyKeySchema.parse("mcp_abc123def456")).toBe("mcp_abc123def456");
  });

  test("rejects CRLF / control-char header-injection sequences", () => {
    expect(() => idempotencyKeySchema.parse("abc\r\nX-Foo: bar")).toThrow();
    expect(() => idempotencyKeySchema.parse("abc\x00def")).toThrow();
    expect(() => idempotencyKeySchema.parse("abc\tdef")).toThrow();
  });

  test("accepts spaces (printable ASCII matches API spec)", () => {
    // The API spec for `Idempotency-Key` is "Printable ASCII, 1-255 characters"
    // which includes 0x20 (space). Mirror that exactly.
    expect(idempotencyKeySchema.parse("abc def")).toBe("abc def");
  });
});

describe("createMailboxInputSchema", () => {
  test("requires a strong password or server-generated password mode", () => {
    expect(
      createMailboxInputSchema.parse({
        domain_id: "dom_123",
        address: "hello",
        password: "StrongPass123",
      }).password,
    ).toBe("StrongPass123");
    expect(() =>
      createMailboxInputSchema.parse({ domain_id: "dom_123", address: "hello" }),
    ).toThrow();
    expect(
      createMailboxInputSchema.parse({
        domain_id: "dom_123",
        address: "hello",
        generate_password: true,
      }).generate_password,
    ).toBe(true);
    expect(() =>
      createMailboxInputSchema.parse({
        domain_id: "dom_123",
        address: "hello",
        password: "StrongPass123",
        generate_password: true,
      }),
    ).toThrow();
    expect(() =>
      createMailboxInputSchema.parse({
        domain_id: "dom_123",
        address: "hello",
        password: "Password1",
      }),
    ).toThrow();
  });
});

describe("listMailboxInboxMessagesInputSchema", () => {
  test("accepts cursor and date pagination with keyword filters", () => {
    const out = listMailboxInboxMessagesInputSchema.parse({
      id: "mbx_abc123",
      folder_role: "inbox",
      cursor: "cur_10",
      after: "2026-01-01T00:00:00.000Z",
      limit: 25,
      has_keyword: "$seen",
    });
    expect(out.cursor).toBe("cur_10");
    expect(out.has_keyword).toBe("$seen");
  });

  test("accepts from, to, subject and has_attachment filters", () => {
    const out = listMailboxInboxMessagesInputSchema.parse({
      id: "mbx_abc123",
      from: "jane@example.com",
      to: "billing",
      subject: "Invoice",
      has_attachment: false,
    });
    expect(out).toMatchObject({
      from: "jane@example.com",
      to: "billing",
      subject: "Invoice",
      has_attachment: false,
    });
    expect(() =>
      listMailboxInboxMessagesInputSchema.parse({ id: "mbx_abc123", has_attachment: "false" }),
    ).toThrow();
    expect(() =>
      listMailboxInboxMessagesInputSchema.parse({ id: "mbx_abc123", subject: "a".repeat(501) }),
    ).toThrow();
  });

  test("rejects ambiguous folder filters", () => {
    expect(() =>
      listMailboxInboxMessagesInputSchema.parse({
        id: "mbx_abc123",
        folder_id: "fld_123",
        folder_role: "inbox",
      }),
    ).toThrow();
  });
});

describe("injectSandboxInboundInputSchema", () => {
  test("accepts an isolated fake inbound message", () => {
    const value = injectSandboxInboundInputSchema.parse({
      id: "mbx_abc123",
      from: "Customer@Example.COM",
      subject: "Sandbox reply",
      text: "Looks good",
      message_id: "<reply-1@example.com>",
    });

    expect(value.from).toBe("customer@example.com");
    expect(value.message_id).toBe("<reply-1@example.com>");
  });

  test("rejects missing content and header injection", () => {
    expect(() =>
      injectSandboxInboundInputSchema.parse({
        id: "mbx_abc123",
        from: "customer@example.com",
        subject: "No body",
      }),
    ).toThrow();
    expect(() =>
      injectSandboxInboundInputSchema.parse({
        id: "mbx_abc123",
        from: "customer@example.com",
        subject: "Hello\r\nBcc: spy@example.com",
        text: "body",
      }),
    ).toThrow();
  });
});

describe("inbox message action schemas", () => {
  test("update requires at least one explicit field", () => {
    expect(
      updateInboxMessageInputSchema.parse({
        id: "mbx_abc123",
        message_id: "eml_123",
        read: true,
      }).read,
    ).toBe(true);
    expect(() =>
      updateInboxMessageInputSchema.parse({ id: "mbx_abc123", message_id: "eml_123" }),
    ).toThrow();
  });

  test("move requires one target", () => {
    expect(
      moveInboxMessageInputSchema.parse({
        id: "mbx_abc123",
        message_id: "eml_123",
        target_role: "archive",
      }).target_role,
    ).toBe("archive");
    expect(() =>
      moveInboxMessageInputSchema.parse({
        id: "mbx_abc123",
        message_id: "eml_123",
        target_role: "archive",
        target_folder_id: "fld_123",
      }),
    ).toThrow();
    expect(() =>
      moveInboxMessageInputSchema.parse({ id: "mbx_abc123", message_id: "eml_123" }),
    ).toThrow();
  });
});

describe("removeSuppressionInputSchema", () => {
  test("normalizes email to lowercase trim", () => {
    const out = removeSuppressionInputSchema.parse({ email: "  Foo@Example.COM " });
    expect(out.email).toBe("foo@example.com");
  });

  test("rejects strings with control chars", () => {
    expect(() => removeSuppressionInputSchema.parse({ email: "a@b\x00.com" })).toThrow();
  });

  test("rejects strings exceeding 254 chars", () => {
    const long = "a".repeat(250) + "@b.com";
    expect(() => removeSuppressionInputSchema.parse({ email: long })).toThrow();
  });
});

describe("createWebhookInputSchema", () => {
  test("accepts public https url", () => {
    const out = createWebhookInputSchema.parse({
      url: "https://example.com/hook",
      events: ["message.received"],
    });
    expect(out.url).toBe("https://example.com/hook");
  });

  test("rejects http", () => {
    expect(() =>
      createWebhookInputSchema.parse({
        url: "http://example.com/hook",
        events: ["message.received"],
      }),
    ).toThrow();
  });

  test("rejects localhost", () => {
    expect(() =>
      createWebhookInputSchema.parse({
        url: "https://localhost/hook",
        events: ["message.received"],
      }),
    ).toThrow();
  });

  test("rejects RFC1918 IPs", () => {
    expect(() =>
      createWebhookInputSchema.parse({
        url: "https://10.0.0.1/hook",
        events: ["message.received"],
      }),
    ).toThrow();
    expect(() =>
      createWebhookInputSchema.parse({
        url: "https://192.168.1.1/hook",
        events: ["message.received"],
      }),
    ).toThrow();
    expect(() =>
      createWebhookInputSchema.parse({
        url: "https://172.16.0.1/hook",
        events: ["message.received"],
      }),
    ).toThrow();
  });

  test("rejects link-local", () => {
    expect(() =>
      createWebhookInputSchema.parse({
        url: "https://169.254.169.254/hook",
        events: ["message.received"],
      }),
    ).toThrow();
  });

  test("rejects .internal hosts", () => {
    expect(() =>
      createWebhookInputSchema.parse({
        url: "https://api.internal/hook",
        events: ["message.received"],
      }),
    ).toThrow();
  });
});

describe("webhook authorization input", () => {
  const base = { url: "https://example.com/hook", events: ["message.received"] };

  test("accepts printable ASCII up to 1024 characters", () => {
    expect(
      createWebhookInputSchema.parse({ ...base, authorization: "Bearer k" }).authorization,
    ).toBe("Bearer k");
    expect(
      createWebhookInputSchema.safeParse({ ...base, authorization: "a".repeat(1024) }).success,
    ).toBe(true);
  });

  test("rejects empty, too long, control and non-ASCII values", () => {
    for (const authorization of [
      "",
      "a".repeat(1025),
      "Bearer k\r\nX: y",
      "Bearer\tk",
      "Bearer é",
    ]) {
      expect(createWebhookInputSchema.safeParse({ ...base, authorization }).success).toBe(false);
    }
  });

  test("update accepts authorization alone, including null", () => {
    expect(updateWebhookInputSchema.parse({ id: "whk_1", authorization: null }).authorization).toBe(
      null,
    );
    expect(
      updateWebhookInputSchema.safeParse({ id: "whk_1", authorization: "Bearer k" }).success,
    ).toBe(true);
    expect(updateWebhookInputSchema.safeParse({ id: "whk_1" }).success).toBe(false);
  });
});

describe("webhook standard_webhooks_secret input", () => {
  const base = { url: "https://example.com/hook", events: ["message.received"] };
  const padded = `whsec_${Buffer.alloc(32, 9).toString("base64")}`;

  test("accepts standard base64 with or without padding and base64url", () => {
    for (const secret of [
      padded,
      padded.replace(/=+$/u, ""),
      `whsec_${Buffer.alloc(32, 251).toString("base64url")}`,
    ]) {
      expect(
        createWebhookInputSchema.safeParse({ ...base, standard_webhooks_secret: secret }).success,
      ).toBe(true);
    }
  });

  test("rejects values without the whsec_ prefix or with other characters", () => {
    for (const secret of ["", "Bearer k", padded.slice(6), `${padded} `, "whsec_a*b"]) {
      expect(
        createWebhookInputSchema.safeParse({ ...base, standard_webhooks_secret: secret }).success,
      ).toBe(false);
    }
  });

  test("update accepts it alone, including null", () => {
    expect(
      updateWebhookInputSchema.parse({ id: "whk_1", standard_webhooks_secret: null })
        .standard_webhooks_secret,
    ).toBeNull();
  });
});

describe("domainVerificationSchema", () => {
  test("accepts the full DNS record verification payload", () => {
    const out = domainVerificationSchema.parse({
      all_verified: true,
      records: {
        mx: true,
        spf: true,
        dkim: true,
        dmarc: true,
      },
      outbound_verified: true,
      outbound_error: false,
      existing_spf: null,
      suggested_spf: null,
      conflicting_mx: [],
      dmarc_valid: true,
      dmarc_exact_match: true,
      dmarc_record_value: "v=DMARC1; p=none;",
      dmarc_managed_externally: false,
    });

    expect(out.records.dmarc).toBe(true);
  });
});

describe("mailbox delivery routing schema", () => {
  test("allows the source mailbox to be both destination and fallback", () => {
    expect(
      updateMailboxDeliveryRoutingInputSchema.safeParse({
        id: "mbx_source",
        mode: "fixed",
        destination_mailbox_id: "mbx_source",
        fallback_mailbox_id: "mbx_source",
      }).success,
    ).toBe(true);
    expect(
      updateMailboxDeliveryRoutingInputSchema.safeParse({
        id: "mbx_source",
        mode: "round_robin",
        destination_mailbox_ids: ["mbx_source", "mbx_b"],
        fallback_mailbox_id: "mbx_source",
      }).success,
    ).toBe(true);
  });

  test("rejects a non-source mailbox used as both destination and fallback", () => {
    expect(
      updateMailboxDeliveryRoutingInputSchema.safeParse({
        id: "mbx_source",
        mode: "fixed",
        destination_mailbox_id: "mbx_destination",
        fallback_mailbox_id: "mbx_destination",
      }).success,
    ).toBe(false);
  });
});

describe("update schemas use nullable instead of refine", () => {
  test("update_domain keeps catch_all_mailbox_id unless it is sent", () => {
    expect(
      updateDomainInputSchema.parse({ id: "dom_abc", public_name: "Studio" }),
    ).not.toHaveProperty("catch_all_mailbox_id");
    expect(() =>
      updateDomainInputSchema.parse({ id: "dom_abc", catch_all_mailbox_id: null }),
    ).not.toThrow();
    expect(() =>
      updateDomainInputSchema.parse({ id: "dom_abc", catch_all_mailbox_id: "mbx_abc" }),
    ).not.toThrow();
  });

  test("update_mailbox requires explicit display_name", () => {
    expect(() => updateMailboxInputSchema.parse({ id: "mbx_abc" })).toThrow();
    expect(() =>
      updateMailboxInputSchema.parse({ id: "mbx_abc", display_name: null }),
    ).not.toThrow();
    expect(() =>
      updateMailboxInputSchema.parse({ id: "mbx_abc", display_name: "Inbox" }),
    ).not.toThrow();
  });

  test("reset_password requires a strong enough password", () => {
    expect(
      resetPasswordInputSchema.parse({
        id: "mbx_abc",
        password: "NewPassword1",
        idempotency_key: "k",
      }).password,
    ).toBe("NewPassword1");
    expect(() =>
      resetPasswordInputSchema.parse({
        id: "mbx_abc",
        password: "password",
        idempotency_key: "k",
      }),
    ).toThrow();
  });

  test("mailbox folders use public snake_case fields", () => {
    expect(
      createMailboxFolderInputSchema.parse({
        id: "mbx_abc",
        name: "VIP",
        parent_id: null,
        idempotency_key: "k",
      }).name,
    ).toBe("VIP");
    expect(
      updateMailboxFolderInputSchema.parse({
        id: "mbx_abc",
        folder_id: "fld_123",
        name: "VIP Clients",
        idempotency_key: "k",
      }).folder_id,
    ).toBe("fld_123");
    expect(() =>
      createMailboxFolderInputSchema.parse({
        id: "mbx_abc",
        name: "Inbox",
        parent_id: null,
        idempotency_key: "k",
      }),
    ).toThrow();
    expect(
      mailboxFoldersSchema.parse({
        object: "mailbox_folders",
        mailbox_id: "mbx_abc",
        address: "hello@example.com",
        data: [
          {
            object: "mailbox_folder",
            id: "fld_123",
            name: "VIP",
            parent_id: null,
            role: null,
            kind: "custom",
            total_emails: 4,
            unread_emails: 1,
            unread_threads: 1,
            sort_order: 20,
          },
        ],
      }).data[0]?.unread_threads,
    ).toBe(1);
  });

  test("mailbox identities use public snake_case fields", () => {
    expect(
      mailboxIdentitiesSchema.parse({
        object: "mailbox_identities",
        mailbox_id: "mbx_abc",
        address: "hello@example.com",
        data: [
          {
            object: "mailbox_identity",
            id: "ident_123",
            name: "Hello",
            email: "hello@example.com",
          },
        ],
      }).data[0]?.email,
    ).toBe("hello@example.com");
  });
});

describe("sendMessageInputSchema", () => {
  test("requires html or text", () => {
    expect(() =>
      sendMessageInputSchema.parse({
        mailbox_id: "mbx_abc",
        to: ["user@example.com"],
        subject: "hi",
      }),
    ).toThrow();
  });

  test("normalizes recipient email to lowercase", () => {
    const out = sendMessageInputSchema.parse({
      mailbox_id: "mbx_abc",
      to: ["User@Example.COM"],
      subject: "hi",
      text: "body",
    });
    expect(out.to).toEqual(["user@example.com"]);
  });

  test("normalizes recipient object email", () => {
    const out = sendMessageInputSchema.parse({
      mailbox_id: "mbx_abc",
      to: [{ address: "User@Example.COM", name: "Alice" }],
      subject: "hi",
      text: "body",
    });
    expect(out.to[0]).toEqual({ address: "user@example.com", name: "Alice" });
  });

  test("rejects display name with control chars", () => {
    expect(() =>
      sendMessageInputSchema.parse({
        mailbox_id: "mbx_abc",
        to: [{ address: "u@x.com", name: "evil\x00name" }],
        subject: "hi",
        text: "body",
      }),
    ).toThrow();
  });

  test("rejects subject with control chars / CRLF (header injection)", () => {
    expect(() =>
      sendMessageInputSchema.parse({
        mailbox_id: "mbx_abc",
        to: ["u@x.com"],
        subject: "hi\r\nBcc: spy@evil.com",
        text: "body",
      }),
    ).toThrow();
  });

  test("rejects in_reply_to with CRLF (header injection)", () => {
    expect(() =>
      sendMessageInputSchema.parse({
        mailbox_id: "mbx_abc",
        to: ["u@x.com"],
        subject: "hi",
        text: "body",
        in_reply_to: "<legit@id>\r\nBcc: spy@evil.com",
      }),
    ).toThrow();
  });

  test("rejects references entries with CRLF (header injection)", () => {
    expect(() =>
      sendMessageInputSchema.parse({
        mailbox_id: "mbx_abc",
        to: ["u@x.com"],
        subject: "hi",
        text: "body",
        references: ["<legit@id>", "<evil>\nBcc: spy@evil.com"],
      }),
    ).toThrow();
  });

  test("accepts durable correlation metadata and RFC 8058 headers", () => {
    const out = sendMessageInputSchema.parse({
      mailbox_id: "mbx_abc",
      to: ["u@example.com"],
      subject: "hi",
      text: "body",
      client_reference: "crm-123",
      metadata: { campaign: "onboarding", step: 2 },
      source_rfc_message_id: "<crm-123@example.com>",
      headers: [
        { name: "List-Unsubscribe", value: "<https://example.com/unsubscribe/123>" },
        { name: "List-Unsubscribe-Post", value: "List-Unsubscribe=One-Click" },
      ],
    });
    expect(out.client_reference).toBe("crm-123");
  });

  test("rejects reserved mixed-case headers and nested metadata", () => {
    for (const name of [
      "X-SeS-Tenant",
      "X-Spam-Status",
      "x-SPAM-result",
      "X-Spam-Score",
      "X-Spam-Flag",
      "X-Spam-LLM",
    ]) {
      expect(() =>
        sendMessageInputSchema.parse({
          mailbox_id: "mbx_abc",
          to: ["u@example.com"],
          subject: "hi",
          text: "body",
          headers: [{ name, value: "spoofed" }],
        }),
      ).toThrow();
    }
    expect(() =>
      sendMessageInputSchema.parse({
        mailbox_id: "mbx_abc",
        to: ["u@example.com"],
        subject: "hi",
        text: "body",
        metadata: { nested: { value: true } },
      }),
    ).toThrow();
  });
});

describe("audience feed schemas", () => {
  test("audience feed output accepts the public response shape", () => {
    const feed = audienceFeedSchema.parse({
      object: "audience_feed",
      audience_id: "aud_123",
      enabled: true,
      title: "Release notes",
      subtitle: null,
      site_url: "https://example.com/",
      canonical_url: "https://example.com/feed.xml",
      author_name: null,
      icon_url: null,
      entry_limit: 25,
      url: "https://shipmail.to/f/audfeed_abc/feed.xml",
      updated_at: "2026-07-28T00:00:00.000Z",
    });
    expect(feed.url).toContain("/f/audfeed_abc/feed.xml");
    expect(feed.canonical_url).toBe("https://example.com/feed.xml");
    expect(feed.entry_limit).toBe(25);
  });

  test("update requires at least one feed setting", () => {
    expect(() => updateAudienceFeedInputSchema.parse({ audience_id: "aud_123" })).toThrow(
      "Provide at least one feed setting to update.",
    );
  });

  test("update accepts a single setting", () => {
    const out = updateAudienceFeedInputSchema.parse({
      audience_id: "aud_123",
      canonical_url: "https://example.com/feed.xml",
      entry_limit: 25,
    });
    expect(out.canonical_url).toBe("https://example.com/feed.xml");
    expect(out.entry_limit).toBe(25);
  });

  // The API caps feed URLs at 2000 characters; the MCP must never accept input the
  // API would reject.
  test("rejects feed URLs longer than the API's 2000 character cap", () => {
    const longUrl = `https://example.com/${"a".repeat(2_000)}`;
    expect(() =>
      updateAudienceFeedInputSchema.parse({ audience_id: "aud_123", site_url: longUrl }),
    ).toThrow("2000 characters or fewer");
    expect(() =>
      updateAudienceFeedInputSchema.parse({ audience_id: "aud_123", canonical_url: longUrl }),
    ).toThrow("2000 characters or fewer");
  });

  test("accepts null settings and rejects invalid entry limits", () => {
    expect(
      updateAudienceFeedInputSchema.parse({
        audience_id: "aud_123",
        canonical_url: null,
        entry_limit: null,
      }),
    ).toMatchObject({ canonical_url: null, entry_limit: null });
    expect(() =>
      updateAudienceFeedInputSchema.parse({ audience_id: "aud_123", entry_limit: 9 }),
    ).toThrow();
    expect(() =>
      updateAudienceFeedInputSchema.parse({ audience_id: "aud_123", entry_limit: 101 }),
    ).toThrow();
    expect(() =>
      updateAudienceFeedInputSchema.parse({ audience_id: "aud_123", entry_limit: 10.5 }),
    ).toThrow();
  });
});

describe("newsletter schemas", () => {
  test("create requires blocks, html, or text", () => {
    const out = createNewsletterInputSchema.parse({
      audience_id: "aud_123",
      sender_identity_id: "nwsid_123",
      name: "July Update",
      subject: "What shipped in July",
      body_html: "<p>Updates</p>",
      styling_mode: "plain",
    });
    expect(out.body_html).toBe("<p>Updates</p>");
    expect(out.styling_mode).toBe("plain");

    expect(() =>
      createNewsletterInputSchema.parse({
        audience_id: "aud_123",
        sender_identity_id: "nwsid_123",
        name: "July Update",
        subject: "What shipped in July",
      }),
    ).toThrow();
  });

  test("create accepts complete block shapes up to the server block limit", () => {
    const blocks = [
      { type: "heading", level: 1, text: "July updates" },
      {
        type: "paragraph",
        body: '<p>Read the <a href="https://example.com/launch">launch notes</a>.</p>',
      },
      { type: "list", ordered: false, items: ["One", "<strong>Two</strong>"] },
      {
        type: "callout",
        variant: "info",
        title: "Quick note",
        body: "A <em>short</em> intro.",
      },
      {
        type: "image",
        url: "https://cdn.example.com/hero.png",
        alt: "Hero",
        align: "right",
        width_percent: 50,
        crop: {
          original_url: "https://cdn.example.com/original.png",
          x: 0.1,
          y: 0,
          width: 0.9,
          height: 1,
        },
      },
      {
        type: "columns",
        ratio: "50-50",
        left: {
          title: "For teams",
          body: "Shared inbox improvements.",
          image_fit: "contain",
        },
        right: { title: "For agents", body: "API and MCP improvements." },
      },
    ] as const;
    const out = createNewsletterInputSchema.parse({
      audience_id: "aud_123",
      sender_identity_id: "nwsid_123",
      name: "July Update",
      subject: "What shipped in July",
      blocks,
    });
    expect(out.blocks?.[1]).toEqual({
      type: "paragraph",
      body: '<p>Read the <a href="https://example.com/launch">launch notes</a>.</p>',
    });
    expect(out.blocks?.[4]).toEqual(blocks[4]);
    for (const invalid of [
      { width_percent: 9 },
      { width_percent: 50.5 },
      { width_percent: 101 },
      { crop: { ...blocks[4].crop, x: 0.5 } },
    ]) {
      expect(
        createNewsletterInputSchema.safeParse({ ...out, blocks: [{ ...blocks[4], ...invalid }] })
          .success,
      ).toBe(false);
    }
    expect(out.blocks?.[5]).toMatchObject({
      type: "columns",
      left: { image_fit: "contain" },
    });

    expect(() =>
      createNewsletterInputSchema.parse({
        audience_id: "aud_123",
        sender_identity_id: "nwsid_123",
        name: "July Update",
        subject: "What shipped in July",
        blocks: Array.from({ length: 201 }, () => ({
          type: "paragraph",
          body: "Too many.",
        })),
      }),
    ).toThrow();
  });

  test("link cards validate URLs, layout and text limits and preserve visibility", () => {
    const card = { type: "link_card", url: "http://example.com/story" } as const;
    const parse = (block: unknown) =>
      updateNewsletterInputSchema.safeParse({ id: "nws_123", blocks: [block] });
    expect(parse(card).success).toBe(true);
    const full = {
      ...card,
      title: "a".repeat(160),
      description: "b".repeat(360),
      image_url: "https://example.com/story.jpg",
      alt: "c".repeat(300),
      layout: "compact",
      visibility: { channel: "web" },
    } as const;
    expect(parse(full).data?.blocks).toEqual([full]);
    expect(
      parse({ ...card, title: null, description: null, image_url: null, alt: null }).success,
    ).toBe(true);
    for (const invalid of [
      { url: undefined },
      { url: "/relative" },
      { url: "mailto:reader@example.com" },
      { url: card.url + "a".repeat(2048) },
      { image_url: "http://example.com/story.jpg" },
      { image_url: full.image_url + "a".repeat(2048) },
      { title: full.title + "a" },
      { description: full.description + "b" },
      { alt: full.alt + "c" },
      { layout: "wide" },
    ]) {
      expect(parse({ ...card, ...invalid }).success).toBe(false);
    }
  });

  test("tables trim text and validate each row against the headers", () => {
    const parse = (block: unknown) =>
      updateNewsletterInputSchema.safeParse({ id: "nws_123", blocks: [block] });
    const table = { type: "table", headers: ["Item", "Price"], rows: [["Cup", ""]] } as const;
    expect(parse(table).data?.blocks).toEqual([table]);
    const full = {
      ...table,
      headers: ["h".repeat(80), "Price", "Stock", "Notes"],
      rows: Array(12).fill(["", "x".repeat(300), "", ""]),
      caption: "c".repeat(120),
      align: ["left", "center", "right", "left"],
      row_headers: false,
      mobile: "grid",
      visibility: { channel: "web" },
    } as const;
    expect(
      parse({
        ...full,
        headers: full.headers.map((value) => " " + value),
        rows: Array(12).fill([" ", "x".repeat(300) + " ", "", ""]),
        caption: full.caption + " ",
      }).data?.blocks,
    ).toEqual([full]);
    expect(newsletterSchema.shape.blocks.parse([full])).toEqual([full]);
    expect(parse({ ...table, caption: null, mobile: "stack" }).success).toBe(true);
    for (const invalid of [
      { headers: ["A"], rows: [["a"]] },
      { headers: Array(5).fill("A"), rows: [Array(5).fill("a")] },
      { headers: ["A", " "] },
      { headers: ["A", "h".repeat(81)] },
      { rows: [] },
      { rows: Array(13).fill(["a", "b"]) },
      {
        rows: [
          ["a", "b"],
          ["a", "b", "c"],
        ],
      },
      { rows: [["a", "x".repeat(301)]] },
      { rows: [[" ", "b"]] },
      { rows: [["", "b"]], row_headers: true },
      { rows: [[" ", ""]], row_headers: false },
      { align: ["left", "right", "center"] },
      { align: ["left", "justify"] },
      { caption: "c".repeat(121) },
      { row_headers: null },
      { mobile: "scroll" },
    ]) {
      expect(parse({ ...table, ...invalid }).success).toBe(false);
    }
  });

  test("tables of contents preserve optional settings and trim titles", () => {
    const parse = (block: unknown) =>
      updateNewsletterInputSchema.safeParse({ id: "nws_123", blocks: [block] });
    const toc = { type: "table_of_contents" } as const;
    expect(parse(toc).data?.blocks).toEqual([toc]);
    const full = {
      ...toc,
      title: "t".repeat(80),
      depth: 3,
      numbered: false,
      linked: false,
      visibility: { channel: "email" },
    } as const;
    expect(parse({ ...full, title: " " + full.title }).data?.blocks).toEqual([full]);
    expect(newsletterSchema.shape.blocks.parse([full])).toEqual([full]);
    for (const title of [null, "", " "]) {
      expect(parse({ ...toc, title, depth: 2 }).success).toBe(true);
    }
    for (const invalid of [
      { depth: 1 },
      { depth: 4 },
      { title: full.title + "t" },
      { linked: null },
      { numbered: 1 },
    ]) {
      expect(parse({ ...toc, ...invalid }).success).toBe(false);
    }
  });

  test("products trim fields, require a current price for discounts and preserve visibility", () => {
    const parse = (block: unknown) =>
      updateNewsletterInputSchema.safeParse({ id: "nws_123", blocks: [block] });
    const product = {
      type: "product",
      image_url: "https://example.com/cup.jpg",
      alt: "a".repeat(300),
      name: "n".repeat(100),
      label: "l".repeat(60),
      url: "https://example.com/shop/cup",
    } as const;
    expect(parse(product).data?.blocks).toEqual([product]);
    const full = {
      ...product,
      description: "d".repeat(300),
      price: "p".repeat(40),
      original_price: "o".repeat(40),
      image_position: "above",
      visibility: { channel: "email", segment_id: "nwsseg_123", segment_rule: "in" },
    } as const;
    const padded = {
      ...full,
      alt: ` ${full.alt} `,
      name: ` ${full.name} `,
      label: ` ${full.label} `,
      description: ` ${full.description} `,
      price: ` ${full.price} `,
      original_price: ` ${full.original_price} `,
    };
    expect(parse(padded).data?.blocks).toEqual([full]);
    expect(newsletterSchema.shape.blocks.parse([full])).toEqual([full]);
    expect(
      parse({ ...product, description: null, price: null, original_price: null }).success,
    ).toBe(true);
    for (const invalid of [
      { image_url: undefined },
      { image_url: "http://example.com/cup.jpg" },
      { alt: " " },
      { alt: product.alt + "a" },
      { name: " " },
      { name: product.name + "n" },
      { label: " " },
      { label: product.label + "l" },
      { url: undefined },
      { url: "http://example.com" },
      { url: "https:example.com" },
      { url: "https://user@example.com" },
      { description: full.description + "d" },
      { price: 10 },
      { price: full.price + "p" },
      { price: "$10", original_price: full.original_price + "o" },
      { original_price: "$12" },
      { price: " ", original_price: "$12" },
      { image_position: "right" },
    ]) {
      expect(parse({ ...product, ...invalid }).success).toBe(false);
    }
  });

  test("galleries validate every image and accept only numeric column settings", () => {
    const parse = (block: unknown) =>
      updateNewsletterInputSchema.safeParse({ id: "nws_123", blocks: [block] });
    const image = { image_url: "https://example.com/cup.jpg", alt: "a".repeat(300) };
    const gallery = {
      type: "gallery",
      images: [image, { ...image, url: null, caption: null }],
    } as const;
    expect(parse(gallery).data?.blocks).toEqual([gallery]);
    const photo = { ...image, caption: "c".repeat(120), url: "https://example.com/cup" };
    const full = {
      type: "gallery",
      images: [photo, image, image, image, image, image],
      columns: 2,
      mobile_columns: 2,
      visibility: { channel: "web" },
    } as const;
    const padded = { ...photo, alt: ` ${photo.alt} `, caption: ` ${photo.caption} ` };
    expect(parse({ ...full, images: [padded, ...full.images.slice(1)] }).data?.blocks).toEqual([
      full,
    ]);
    expect(newsletterSchema.shape.blocks.parse([full])).toEqual([full]);
    for (const invalid of [
      { images: [image] },
      { images: [...full.images, image] },
      { columns: 1 },
      { columns: "3" },
      { mobile_columns: 3 },
      { mobile_columns: "1" },
    ]) {
      expect(parse({ ...gallery, ...invalid }).success).toBe(false);
    }
    for (const invalid of [
      { image_url: "http://example.com/cup.jpg" },
      { alt: " " },
      { alt: image.alt + "a" },
      { caption: photo.caption + "c" },
      { url: "http://example.com" },
      { url: "https://user:pass@example.com" },
    ]) {
      expect(parse({ ...gallery, images: [image, { ...image, ...invalid }] }).success).toBe(false);
    }
  });

  test("polls trim before validation and preserve settings and visibility", () => {
    const poll = { type: "poll", question: "Next topic?", answers: ["API", "Email"] } as const;
    const parse = (block: unknown) =>
      updateNewsletterInputSchema.safeParse({ id: "nws_123", blocks: [block] });
    expect(parse(poll).data?.blocks).toEqual([poll]);
    const full = {
      ...poll,
      question: "a".repeat(160),
      answers: ["b".repeat(80), "API", "Email", "Domains", "Calendar", "Feeds"],
      allow_comments: false,
      show_results: false,
      visibility: { channel: "email", segment_id: "nwsseg_123", segment_rule: "in" },
    } as const;
    const padded = {
      ...full,
      question: ` ${full.question} `,
      answers: full.answers.map((answer) => ` ${answer} `),
    };
    expect(parse(padded).data?.blocks).toEqual([full]);
    expect(newsletterSchema.shape.blocks.parse([full])).toEqual([full]);
    for (const invalid of [
      { question: undefined },
      { question: " " },
      { question: "a".repeat(161) },
      { answers: undefined },
      { answers: ["Only"] },
      { answers: [...full.answers, "More"] },
      { answers: ["API", " aPi "] },
      { answers: ["API", " "] },
      { answers: ["API", "b".repeat(81)] },
      { allow_comments: null },
      { show_results: "false" },
    ]) {
      expect(parse({ ...poll, ...invalid }).success).toBe(false);
    }
  });

  test("blocks accept a visibility for a channel or a segment", () => {
    const base = {
      audience_id: "aud_123",
      sender_identity_id: "nwsid_123",
      name: "July Update",
      subject: "What shipped in July",
    };
    const out = createNewsletterInputSchema.parse({
      ...base,
      blocks: [
        { type: "paragraph", body: "Reply to this email", visibility: { channel: "email" } },
        {
          type: "button",
          label: "Members area",
          url: "https://example.com/members",
          visibility: { segment_id: "nwsseg_123", segment_rule: "not_in" },
        },
      ],
    });
    expect(out.blocks?.[0]?.visibility).toEqual({ channel: "email" });
    expect(out.blocks?.[1]?.visibility).toEqual({
      segment_id: "nwsseg_123",
      segment_rule: "not_in",
    });
    expect(
      createNewsletterInputSchema.safeParse({
        ...base,
        blocks: [{ type: "divider", visibility: { channel: "sms" } }],
      }).success,
    ).toBe(false);
  });

  test("blocks accept an event block with a newsletter event ID", () => {
    const base = {
      audience_id: "aud_123",
      sender_identity_id: "nwsid_123",
      name: "July Update",
      subject: "What shipped in July",
    };
    const out = createNewsletterInputSchema.parse({
      ...base,
      blocks: [{ type: "event", event_id: "nwsevt_abcdefghijklmnopqrstuvwx" }],
    });
    expect(out.blocks?.[0]).toEqual({ type: "event", event_id: "nwsevt_abcdefghijklmnopqrstuvwx" });
    for (const event_id of [
      "nwsevt_short",
      "evt_abcdefghijklmnopqrstuvwx",
      "nwsevt_ABCDEFGHIJKLMNOPQRSTUVWX",
    ]) {
      expect(
        createNewsletterInputSchema.safeParse({ ...base, blocks: [{ type: "event", event_id }] })
          .success,
      ).toBe(false);
    }
  });

  test("create from changelog accepts entries and media", () => {
    const out = createNewsletterFromChangelogInputSchema.parse({
      audience_id: "aud_123",
      sender_identity_id: "nwsid_123",
      name: "July Update",
      subject: "What shipped in July",
      tone: "technical",
      styling_mode: "plain",
      entries: [
        {
          title: "Media library",
          body: "Reuse uploaded assets.",
          media: [
            {
              kind: "video",
              video_url: "https://cdn.example.com/demo.mp4",
              thumbnail_url: "https://cdn.example.com/demo.jpg",
              label: "Watch demo",
            },
          ],
        },
      ],
    });
    expect(out.entries[0]?.title).toBe("Media library");
    expect(out.styling_mode).toBe("plain");
  });

  test("update accepts explicit nullable fields and rejects id-only input", () => {
    expect(
      updateNewsletterInputSchema.parse({
        id: "nws_123",
        preview_text: null,
        idempotency_key: "k",
      }).preview_text,
    ).toBeNull();
    expect(
      updateNewsletterInputSchema.parse({
        id: "nws_123",
        styling_mode: "styled",
      }).styling_mode,
    ).toBe("styled");
    expect(
      updateNewsletterInputSchema.parse({
        id: "nws_123",
        track_engagement: false,
      }).track_engagement,
    ).toBe(false);
    expect(() =>
      updateNewsletterInputSchema.parse({ id: "nws_123", track_engagement: "yes" }),
    ).toThrow();
    expect(
      updateNewsletterInputSchema.parse({ id: "nws_123", add_utm_tags: true }).add_utm_tags,
    ).toBe(true);
    expect(() =>
      updateNewsletterInputSchema.parse({ id: "nws_123", add_utm_tags: "yes" }),
    ).toThrow();
    expect(() => updateNewsletterInputSchema.parse({ id: "nws_123" })).toThrow();
    expect(() =>
      createNewsletterInputSchema.parse({
        audience_id: "aud_123",
        sender_identity_id: "nwsid_123",
        name: "July Update",
        subject: "What shipped in July",
        body_text: "Updates",
        styling_mode: "minimal",
      }),
    ).toThrow();
  });

  test("blocks with body_html stay accepted; content_markdown comes alone", () => {
    const blocks = [{ type: "paragraph", body: "Hi" }];
    expect(
      updateNewsletterInputSchema.safeParse({ id: "nws_123", blocks, body_html: "<p>Hi</p>" })
        .success,
    ).toBe(true);
    expect(
      createNewsletterInputSchema.safeParse({
        audience_id: "aud_123",
        sender_identity_id: "nwsid_123",
        name: "July Update",
        subject: "What shipped in July",
        blocks,
        body_html: "<p>Hi</p>",
      }).success,
    ).toBe(true);
    expect(
      updateNewsletterInputSchema.safeParse({ id: "nws_123", blocks, content_markdown: "Hi" })
        .success,
    ).toBe(false);
  });

  test("test send normalizes recipient email", () => {
    const out = sendNewsletterTestInputSchema.parse({
      id: "nws_123",
      recipient_email: "  User@Example.COM ",
    });
    expect(out.recipient_email).toBe("user@example.com");
  });

  test("schedule requires an ISO datetime", () => {
    expect(
      scheduleNewsletterInputSchema.parse({
        id: "nws_123",
        scheduled_at: "2026-08-01T09:00:00.000Z",
      }).scheduled_at,
    ).toBe("2026-08-01T09:00:00.000Z");
    expect(() =>
      scheduleNewsletterInputSchema.parse({
        id: "nws_123",
        scheduled_at: "tomorrow morning",
      }),
    ).toThrow();
  });

  test("newsletter output accepts a newsletter held in review", () => {
    expect(newsletterSchema.shape.status.parse("in_review")).toBe("in_review");
  });

  test("newsletter output accepts detached sending configuration for history", () => {
    expect(
      newsletterSchema.parse({
        object: "newsletter",
        id: "nws_123",
        audience_id: "aud_123",
        sender_identity_id: null,
        newsletter_domain_id: null,
        name: "July Update",
        subject: "What shipped in July",
        published_at: null,
        archive_url: null,
        preview_text: null,
        from_name: "Shipmail",
        from_address: "updates@example.com",
        reply_to_address: null,
        blocks: [{ type: "paragraph", body: "<p>Updates</p>" }],
        body_html: "<p>Updates</p>",
        body_text: null,
        status: "sent",
        archive_visibility: "private",
        publish_target: "email_and_website",
        view_in_browser: false,
        feed_entry_url: null,
        styling_mode: "styled",
        topics: [],
        track_engagement: true,
        add_utm_tags: false,
        opened_count: 12,
        clicked_count: 4,
        feed_click_count: 7,
        send_limit: null,
        held_count: 0,
        subject_b: null,
        subject_test_percent: null,
        subject_test_hours: null,
        subject_test_winner: null,
        subject_test_decided_at: null,
        preflight_status: "not_run",
        preflight_results: {},
        send_window_hours: 6,
        send_rate_per_hour: 100,
        recipient_count: 0,
        sent_count: 0,
        delivered_count: 0,
        bounced_count: 0,
        complained_count: 0,
        failed_count: 0,
        skipped_count: 0,
        last_test_sent_at: null,
        last_test_recipient: null,
        content_changed_since_test_send: false,
        scheduled_at: null,
        approved_at: null,
        started_at: null,
        completed_at: null,
        cancelled_at: null,
        created_at: "2026-07-03T00:00:00.000Z",
        updated_at: "2026-07-03T00:00:00.000Z",
      }).id,
    ).toBe("nws_123");
  });

  test("newsletter domain output accepts the public response shape", () => {
    expect(
      newsletterDomainSchema.parse({
        object: "newsletter_domain",
        id: "nwsdom_123",
        root_domain_name: "example.com",
        domain_name: "updates.example.com",
        from_local_part: "updates",
        from_address: "updates@updates.example.com",
        mail_from_domain: null,
        reply_to_address: "hello@example.com",
        status: "verified",
        dkim_status: "verified",
        mail_from_status: "verified",
        spf_status: "verified",
        dmarc_status: "verified",
        verified_at: "2026-07-03T00:00:00.000Z",
        dns_records: [
          {
            key: "mail_from_mx",
            type: "MX",
            host: "mail.updates.example.com",
            value: "feedback-smtp.eu-west-1.amazonses.com",
            priority: 10,
            ttl: 300,
            description: "Routes bounce notifications for newsletters.",
          },
        ],
        created_at: "2026-07-03T00:00:00.000Z",
        updated_at: "2026-07-03T00:00:00.000Z",
      }).id,
    ).toBe("nwsdom_123");
  });

  test("newsletter domain input accepts null for the hosted main domain", () => {
    expect(
      createNewsletterDomainInputSchema.parse({
        root_domain: "example.com",
        subdomain: null,
        reply_to_address: "hello@example.com",
      }),
    ).toMatchObject({ subdomain: null });
  });
});

describe("sendMessageInputSchema attachment cutover", () => {
  test("accepts staged attachment IDs", () => {
    const out = sendMessageInputSchema.parse({
      mailbox_id: "mbx_123",
      to: ["recipient@example.com"],
      subject: "Report",
      text: "Attached.",
      staged_attachment_ids: ["sat_abc123"],
    });
    expect(out.staged_attachment_ids).toEqual(["sat_abc123"]);
  });

  test("rejects removed base64 attachment inputs", () => {
    expect(() =>
      sendMessageInputSchema.parse({
        mailbox_id: "mbx_123",
        to: ["recipient@example.com"],
        subject: "Report",
        text: "Attached.",
        attachments: [{ filename: "report.pdf", content: "AAAA" }],
      }),
    ).toThrow();
  });

  test("rejects malformed staged attachment IDs", () => {
    expect(() =>
      sendMessageInputSchema.parse({
        mailbox_id: "mbx_123",
        to: ["recipient@example.com"],
        subject: "Report",
        text: "Attached.",
        staged_attachment_ids: ["../sat_abc123"],
      }),
    ).toThrow();
  });
});

describe("createDomainInputSchema", () => {
  test("accepts a valid domain name", () => {
    expect(() => createDomainInputSchema.parse({ name: "example.com" })).not.toThrow();
    expect(() => createDomainInputSchema.parse({ name: "mail.example.co.uk" })).not.toThrow();
  });

  test("rejects names that are not domain-shaped", () => {
    expect(() => createDomainInputSchema.parse({ name: "not a domain" })).toThrow();
    expect(() => createDomainInputSchema.parse({ name: "evil.com\r\nX-Header: x" })).toThrow();
    expect(() => createDomainInputSchema.parse({ name: "example" })).toThrow();
    expect(() => createDomainInputSchema.parse({ name: "-bad.com" })).toThrow();
    expect(() => createDomainInputSchema.parse({ name: "bad-.com" })).toThrow();
  });
});

describe("paginationInputSchema cursor", () => {
  test("accepts a base64-ish cursor", () => {
    expect(() =>
      paginationInputSchema.parse({ cursor: "eyJhYmMiOiJkZWYifQ==", limit: 25 }),
    ).not.toThrow();
  });

  test("rejects cursors with control chars", () => {
    expect(() =>
      paginationInputSchema.parse({ cursor: "abc\r\nX-Header: x", limit: 25 }),
    ).toThrow();
  });

  test("rejects cursors with whitespace", () => {
    expect(() => paginationInputSchema.parse({ cursor: "abc def", limit: 25 })).toThrow();
  });
});

describe("idempotencyKeySchema", () => {
  test("accepts up to 255 printable ASCII (matches API spec)", () => {
    const long = "x".repeat(255);
    expect(idempotencyKeySchema.parse(long)).toBe(long);
  });

  test("rejects 256 chars", () => {
    expect(() => idempotencyKeySchema.parse("x".repeat(256))).toThrow();
  });
});

describe("listWebhookDeliveriesInputSchema", () => {
  test("accepts known status and event_type enums", () => {
    expect(() =>
      listWebhookDeliveriesInputSchema.parse({
        id: "whk_abc",
        status: "delivered",
        event_type: "message.received",
        limit: 25,
      }),
    ).not.toThrow();
  });

  test("rejects unknown status values", () => {
    expect(() =>
      listWebhookDeliveriesInputSchema.parse({ id: "whk_abc", status: "bogus", limit: 25 }),
    ).toThrow();
  });

  test("rejects unknown event_type values", () => {
    expect(() =>
      listWebhookDeliveriesInputSchema.parse({
        id: "whk_abc",
        event_type: "message.zomg",
        limit: 25,
      }),
    ).toThrow();
  });
});

describe("suppressionSchema", () => {
  test("accepts the OpenAPI reasons and scopes", () => {
    for (const reason of ["hard_bounce", "complaint", "manual", "soft_bounce"] as const) {
      for (const scope of ["all", "marketing"] as const) {
        expect(() =>
          suppressionSchema.parse({
            object: "suppression",
            email_address: "u@example.com",
            reason,
            scope,
            expires_at: reason === "soft_bounce" ? "2026-02-01T00:00:00Z" : null,
            paused: false,
            paused_until: null,
            created_at: "2026-01-01T00:00:00Z",
            source: "suppression",
          }),
        ).not.toThrow();
      }
    }
  });

  test("rejects a scope outside the OpenAPI enum", () => {
    expect(() =>
      suppressionSchema.parse({
        object: "suppression",
        email_address: "u@example.com",
        reason: "complaint",
        scope: "everything",
        expires_at: null,
        paused: false,
        paused_until: null,
        created_at: "2026-01-01T00:00:00Z",
        source: "suppression",
      }),
    ).toThrow();
  });

  test("accepts a reason the server adds after this build", () => {
    expect(
      suppressionSchema.parse({
        object: "suppression",
        email_address: "u@example.com",
        reason: "spam_trap",
        scope: "all",
        expires_at: null,
        paused: false,
        paused_until: null,
        created_at: "2026-01-01T00:00:00Z",
        source: "suppression",
      }).reason,
    ).toBe("spam_trap");
  });

  test("keeps a list entry from a source the server adds after this build", () => {
    expect(
      suppressionEntrySchema.parse({
        object: "suppression",
        email_address: "u@example.com",
        reason: "role_account",
        scope: "marketing",
        expires_at: null,
        paused: false,
        paused_until: null,
        created_at: "2026-01-01T00:00:00Z",
        source: "role_account_list",
      }),
    ).toMatchObject({ source: "role_account_list", reason: "role_account" });
  });
});

describe("server-owned enums that grow", () => {
  const recipient = {
    object: "newsletter_recipient",
    id: "nwsrcp_1",
    newsletter_id: "nws_1",
    email_address: "u@example.com",
    status: "deferred_by_isp",
    reason: "isp_throttled",
    subscriber_id: null,
    sent_at: null,
    delivered_at: null,
    bounced_at: null,
    complained_at: null,
    unsubscribed_at: null,
    created_at: "2026-01-01T00:00:00Z",
  };

  test("output schemas accept a recipient status and reason added later", () => {
    expect(newsletterRecipientSchema.parse(recipient)).toMatchObject({
      status: "deferred_by_isp",
      reason: "isp_throttled",
    });
  });

  test("output schemas accept a webhook event added later", () => {
    expect(
      webhookSchema.parse({
        object: "webhook",
        id: "wh_1",
        url: "https://example.com/hook",
        events: ["message.received", "newsletter.recipient.opened"],
        active: true,
        description: null,
        mailbox_ids: null,
        domain_ids: null,
        has_authorization: false,
        has_standard_webhooks_secret: true,
        include_reply_text: false,
        authenticated_senders_only: false,
        allowed_senders: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      }).events,
    ).toEqual(["message.received", "newsletter.recipient.opened"]);
  });

  test("input schemas still refuse values the server does not know", () => {
    expect(() =>
      listNewsletterRecipientsInputSchema.parse({ id: "nws_1", status: "deferred_by_isp" }),
    ).toThrow();
    expect(() =>
      createWebhookInputSchema.parse({
        url: "https://example.com/hook",
        events: ["newsletter.recipient.opened"],
      }),
    ).toThrow();
  });
});

describe("createWebhookInputSchema (SSRF coverage via publicHttpsUrlSchema)", () => {
  test("rejects bracketed IPv6 loopback (regression for previous SSRF gap)", () => {
    expect(() =>
      createWebhookInputSchema.parse({
        url: "https://[::1]/hook",
        events: ["message.received"],
      }),
    ).toThrow();
  });

  test("rejects 0.0.0.0", () => {
    expect(() =>
      createWebhookInputSchema.parse({
        url: "https://0.0.0.0/hook",
        events: ["message.received"],
      }),
    ).toThrow();
  });

  test("rejects IPv4-mapped IPv6 to private space", () => {
    expect(() =>
      createWebhookInputSchema.parse({
        url: "https://[::ffff:127.0.0.1]/hook",
        events: ["message.received"],
      }),
    ).toThrow();
  });

  test("rejects decimal-int IPv4 hostnames", () => {
    expect(() =>
      createWebhookInputSchema.parse({
        url: "https://2130706433/hook",
        events: ["message.received"],
      }),
    ).toThrow();
  });
});

describe("scheduledMessageSchema", () => {
  const scheduled = {
    object: "scheduled_message",
    id: "msg_123",
    scheduled_message_id: "sch_123",
    kind: "scheduled",
    mailbox_id: "mbx_123",
    mailbox_address: "hello@example.com",
    from_address: "hello@example.com",
    identity_id: "ident_123",
    mode: "live",
    subject: "Hello",
    to: [],
    cc: [],
    bcc: [],
    attachments: [],
    scheduled_at: "2026-08-01T08:00:00.000Z",
    created_at: "2026-07-24T12:00:00.000Z",
    updated_at: "2026-07-24T12:00:00.000Z",
    last_error: null,
  } as const;

  test("accepts the cancellation field in send, reply and update inputs and scheduled output", () => {
    const schedule = { scheduled_at: scheduled.scheduled_at, cancel_if_replied: true };
    const envelope = { to: ["you@example.com"], text: "Follow-up", ...schedule };
    expect(
      sendMessageInputSchema.parse({ mailbox_id: "mbx_123", subject: "Follow-up", ...envelope }),
    ).toMatchObject(schedule);
    expect(replyToMessageInputSchema.parse({ id: "msg_123", ...envelope })).toMatchObject(schedule);
    expect(
      updateScheduledMessageInputSchema.parse({ id: "msg_123", cancel_if_replied: false }),
    ).toMatchObject({ cancel_if_replied: false });
    expect(
      updateScheduledMessageInputSchema.safeParse({ id: "msg_123", cancel_if_replied: "true" })
        .success,
    ).toBe(false);
    const cancelled = {
      status: "cancelled",
      cancel_if_replied: true,
      cancel_reason: "recipient_replied",
    };
    expect(scheduledMessageSchema.parse({ ...scheduled, ...cancelled })).toMatchObject(cancelled);
  });

  test("reads a settling message, and one from a server without the status", () => {
    expect(scheduledMessageSchema.parse({ ...scheduled, status: "settling" }).status).toBe(
      "settling",
    );
    expect(scheduledMessageSchema.parse(scheduled).status).toBeUndefined();
  });
});

describe("updateInboxThreadAttentionInputSchema", () => {
  const base = { id: "550e8400-e29b-41d4-a716-446655440000", thread_id: "thr_123" };

  test("accepts an assignment without a version", () => {
    expect(
      updateInboxThreadAttentionInputSchema.safeParse({ ...base, assigned_member_id: "mem_1" })
        .success,
    ).toBe(true);
    expect(
      updateInboxThreadAttentionInputSchema.safeParse({ ...base, assigned_member_id: null })
        .success,
    ).toBe(true);
  });

  test("accept version 0, which a conversation has until its first change", () => {
    expect(
      updateInboxThreadAttentionInputSchema.safeParse({ ...base, done: true, expected_version: 0 })
        .success,
    ).toBe(true);
    expect(
      createInboxReplyDraftInputSchema.safeParse({ ...base, text: "Thanks", expected_version: 0 })
        .success,
    ).toBe(true);
  });

  test("still requires a version with done, and refuses mixing it with assignment", () => {
    expect(updateInboxThreadAttentionInputSchema.safeParse({ ...base, done: true }).success).toBe(
      false,
    );
    expect(
      updateInboxThreadAttentionInputSchema.safeParse({
        ...base,
        done: true,
        expected_version: 2,
        assigned_member_id: "mem_1",
      }).success,
    ).toBe(false);
    expect(
      updateInboxThreadAttentionInputSchema.safeParse({
        ...base,
        track_reply: true,
        follow_up_at: "2027-01-15T09:00:00Z",
        expected_version: 2,
      }).success,
    ).toBe(true);
    expect(
      updateInboxThreadAttentionInputSchema.safeParse({
        ...base,
        track_reply: true,
      }).success,
    ).toBe(false);
    expect(
      updateInboxThreadAttentionInputSchema.safeParse({
        ...base,
        done: true,
        track_reply: true,
        expected_version: 2,
      }).success,
    ).toBe(false);
    expect(
      updateInboxThreadAttentionInputSchema.safeParse({
        ...base,
        track_reply: true,
        expected_version: 2,
        assigned_member_id: "mem_1",
      }).success,
    ).toBe(false);
  });
});

describe("signup sources", () => {
  test("accept what REST accepts: trimmed and lowercased before the slug check", () => {
    const added = addSubscriberInputSchema.parse({
      audience_id: "aud_1",
      email_address: "reader@example.com",
      signup_source: " Checklist ",
    });
    expect(added.signup_source).toBe("checklist");
    const graph = newsletterFlowGraphSchema.parse({
      trigger: { kind: "subscribed", source: " Course " },
      first: null,
      steps: {},
    });
    expect(graph.trigger).toEqual({ kind: "subscribed", source: "course" });
    expect(
      addSubscriberInputSchema.safeParse({
        audience_id: "aud_1",
        email_address: "reader@example.com",
        signup_source: "two words",
      }).success,
    ).toBe(false);
  });
});
