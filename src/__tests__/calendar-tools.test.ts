import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { beforeEach, describe, expect, test } from "bun:test";
import { ShipmailClient } from "shipmail";

import { registerTools } from "../tools.js";

// Verifies the calendar + booking-page MCP tools translate their inputs into the
// correct REST request (method, path, query, body) and forward the validated
// upstream response back through the declared output schema.

type CapturedRequest = { url: string; method: string; body: unknown };

const ADDRESS = "orders@papertrail-studio.test";
const OPAQUE_EVENT_ID = "evt:opaque.123";
let captured: CapturedRequest[] = [];

function eventPayload(overrides: Record<string, unknown> = {}) {
  return {
    object: "calendar_event",
    id: "evt_1",
    revision: "a".repeat(64),
    mailbox: ADDRESS,
    calendar_id: "cal_1",
    uid: "uid-1",
    title: "Sync",
    invitation_language: "fr",
    description: null,
    location: null,
    video_url: null,
    all_day: false,
    start: "2026-08-01T14:00:00Z",
    end: "2026-08-01T14:30:00Z",
    timezone: "Europe/Paris",
    duration: "PT30M",
    status: "confirmed",
    free_busy_status: "busy",
    privacy: null,
    color: null,
    recurrence: null,
    recurrence_id: null,
    reminders: [],
    organizer: { email: ADDRESS, name: "Orders" },
    attendees: [{ email: "guest@example.com", name: "Guest", status: "needs-action" }],
    created_at: null,
    updated_at: null,
    read_only: false,
    ...overrides,
  };
}

function mutationEventPayload(overrides: Record<string, unknown> = {}) {
  return eventPayload({
    invitation_outcomes: [],
    invitation_failures: [],
    ...overrides,
  });
}

function bookingPayload() {
  return {
    object: "booking_page",
    id: "bkp_1",
    mailbox: ADDRESS,
    slug: "intro",
    url: "https://shipmail.to/book/acme/intro",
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
    zoom_cloud_recording: false,
    zoom_meeting_summary: false,
    last_bookable_date: "2027-01-05",
    redirect_url: "https://example.com/thanks",
    conferencing_provider: "google_meet",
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
  };
}

function bookingLinkPayload(overrides: Record<string, unknown> = {}) {
  return {
    object: "booking_link",
    id: "bkp_link",
    mailbox: ADDRESS,
    slug: "o--abc123",
    url: "https://shipmail.to/book/papertrail-studio.test/o--abc123",
    name: "Call with Sam",
    description: null,
    duration_minutes: 30,
    timezone: "Europe/Lisbon",
    offered_ranges: [{ start: "2026-11-02T09:00:00.000Z", end: "2026-11-02T12:00:00.000Z" }],
    source_page_id: null,
    buffer_minutes: 0,
    minimum_notice_minutes: 0,
    conferencing_provider: null,
    max_bookings: 1,
    bookings_count: 0,
    expires_at: null,
    status: "open",
    created_at: "2026-10-21T10:00:00.000Z",
    ...overrides,
  };
}

async function buildPair(responder: (req: CapturedRequest) => unknown) {
  const shipmail = new ShipmailClient({
    apiKey: "sk_test",
    baseUrl: "https://shipmail.to/api/v1",
    maxRetries: 0,
    fetch: (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      const body = init?.body ? JSON.parse(init.body as string) : undefined;
      const req = { url, method, body };
      captured.push(req);
      const payload = responder(req);
      const status = method === "DELETE" ? 204 : method === "POST" ? 201 : 200;
      return new Response(payload === undefined ? null : JSON.stringify(payload), {
        status,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch,
  });
  const server = new McpServer({ name: "test", version: "0.0.0" });
  registerTools(server, shipmail, undefined);
  const client = new Client({ name: "test-client", version: "0.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

describe("calendar + booking MCP tools", () => {
  beforeEach(() => {
    captured = [];
  });

  test("respond_to_invitation POSTs the answer to /messages/{id}/invitation", async () => {
    const client = await buildPair(() => ({
      object: "invitation_response",
      message_id: "msg_invite",
      response: "accepted",
      replied: true,
      calendar_event_id: "evt_1",
    }));
    const result = await client.callTool({
      name: "shipmail_respond_to_invitation",
      arguments: { id: "msg_invite", response: "accepted" },
    });
    expect(result.isError).toBeFalsy();
    const req = captured[0];
    expect(req?.method).toBe("POST");
    expect(new URL(req?.url ?? "").pathname).toBe("/api/v1/messages/msg_invite/invitation");
    expect(req?.body).toEqual({ response: "accepted" });
    expect(result.structuredContent).toEqual({
      invitation: {
        object: "invitation_response",
        message_id: "msg_invite",
        response: "accepted",
        replied: true,
        calendar_event_id: "evt_1",
      },
    });
  });

  test("respond_to_invitation refuses an answer it does not know", async () => {
    const client = await buildPair(() => ({}));
    const result = await client.callTool({
      name: "shipmail_respond_to_invitation",
      arguments: { id: "msg_invite", response: "maybe" },
    });
    expect(result.isError).toBe(true);
    expect(captured).toHaveLength(0);
  });

  test("create_calendar_event POSTs to /calendar/events with the event body", async () => {
    const skipped = { recipient: "guest@example.com", reason: "send_invitations_false" };
    const client = await buildPair(() => mutationEventPayload({ invitation_skipped: [skipped] }));
    const result = await client.callTool({
      name: "shipmail_create_calendar_event",
      arguments: {
        mailbox: ADDRESS,
        operation_key: "calendar-create-0001",
        send_invitations: false,
        title: "Sync",
        invitation_language: "fr",
        start: "2026-08-01T14:00:00",
        attendees: [{ email: "guest@example.com", name: "Guest" }],
      },
    });
    expect(result.isError).toBeFalsy();
    const req = captured[0];
    expect(req?.method).toBe("POST");
    expect(new URL(req?.url ?? "").pathname).toBe("/api/v1/calendar/events");
    expect(req?.body).toMatchObject({
      mailbox: ADDRESS,
      operation_key: "calendar-create-0001",
      send_invitations: false,
      title: "Sync",
      invitation_language: "fr",
      start: "2026-08-01T14:00:00",
      attendees: [{ email: "guest@example.com", name: "Guest" }],
    });
    const sc = (result.structuredContent ?? {}) as {
      event?: { id?: string; invitation_outcomes?: unknown[]; invitation_skipped?: unknown[] };
    };
    expect(sc.event?.id).toBe("evt_1");
    expect(sc.event?.invitation_outcomes).toEqual([]);
    expect(sc.event?.invitation_skipped).toEqual([skipped]);
  });

  test("list_calendar_events forwards the trimmed q search text", async () => {
    const client = await buildPair(() => ({
      data: [eventPayload()],
      pagination: { next_cursor: null, has_more: false },
    }));
    await client.callTool({
      name: "shipmail_list_calendar_events",
      arguments: {
        mailbox: ADDRESS,
        from: "2026-08-01T00:00:00Z",
        to: "2026-08-08T00:00:00Z",
        q: "  board review ",
      },
    });
    const url = new URL(captured[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/calendar/events");
    expect(url.searchParams.get("q")).toBe("board review");
  });

  test("list_calendar_events rejects an empty q", async () => {
    const client = await buildPair(() => ({
      data: [],
      pagination: { next_cursor: null, has_more: false },
    }));
    const result = await client.callTool({
      name: "shipmail_list_calendar_events",
      arguments: {
        mailbox: ADDRESS,
        from: "2026-08-01T00:00:00Z",
        to: "2026-08-08T00:00:00Z",
        q: "   ",
      },
    });
    expect(result.isError).toBe(true);
    expect(captured).toEqual([]);
  });

  test("list_calendars returns mailbox and subscribed calendars", async () => {
    const client = await buildPair(() => ({
      data: [
        {
          object: "calendar",
          id: "b",
          kind: "mailbox",
          mailbox: ADDRESS,
          name: "Calendar",
          color: null,
          is_default: true,
          read_only: false,
        },
        {
          object: "calendar",
          id: "xcal_0000000000000000000000aa",
          kind: "subscription",
          mailbox: ADDRESS,
          name: "Family",
          color: "teal",
          is_default: false,
          read_only: true,
          blocks_time: true,
          shows_titles: false,
          status: "active",
          events_ready: true,
          last_synced_at: null,
          sync_failing: false,
        },
      ],
    }));
    const result = await client.callTool({
      name: "shipmail_list_calendars",
      arguments: { mailbox: ADDRESS },
    });
    expect(result.isError).toBeFalsy();
    const url = new URL(captured[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/calendar/calendars");
    expect(url.searchParams.get("mailbox")).toBe(ADDRESS);
    const sc = result.structuredContent as { data?: { kind: string; read_only: boolean }[] };
    expect(sc.data?.map((calendar) => [calendar.kind, calendar.read_only])).toEqual([
      ["mailbox", false],
      ["subscription", true],
    ]);
  });

  test("get_calendar_event returns a read-only subscribed event", async () => {
    const client = await buildPair(() =>
      eventPayload({
        id: "xevt_abc",
        calendar_id: "xcal_0000000000000000000000aa",
        uid: null,
        read_only: true,
      }),
    );
    const result = await client.callTool({
      name: "shipmail_get_calendar_event",
      arguments: { id: "xevt_abc", mailbox: ADDRESS },
    });
    expect(result.isError).toBeFalsy();
    const sc = result.structuredContent as { event?: { read_only?: boolean } };
    expect(sc.event?.read_only).toBe(true);
  });

  test("update_calendar_event marks a subscribed event free", async () => {
    const client = await buildPair(() =>
      mutationEventPayload({ id: "xevt_abc", free_busy_status: "free", read_only: true }),
    );
    const result = await client.callTool({
      name: "shipmail_update_calendar_event",
      arguments: { id: "xevt_abc", mailbox: ADDRESS, free_busy_status: "free" },
    });
    expect(result.isError).toBeFalsy();
    const sc = result.structuredContent as { event?: { free_busy_status?: string } };
    expect(sc.event?.free_busy_status).toBe("free");
  });

  test("get_calendar_event forwards the mailbox query param", async () => {
    const client = await buildPair(() => eventPayload());
    await client.callTool({
      name: "shipmail_get_calendar_event",
      arguments: { id: OPAQUE_EVENT_ID, mailbox: ADDRESS },
    });
    const url = new URL(captured[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/calendar/events/evt%3Aopaque.123");
    expect(url.searchParams.get("mailbox")).toBe(ADDRESS);
  });

  test("update_calendar_event accepts opaque event ids", async () => {
    const client = await buildPair(() => mutationEventPayload());
    const result = await client.callTool({
      name: "shipmail_update_calendar_event",
      arguments: {
        id: OPAQUE_EVENT_ID,
        mailbox: ADDRESS,
        operation_key: "calendar-update-0001",
        expected_revision: "a".repeat(64),
        send_guest_updates: false,
        invitation_language: "es",
        location: null,
      },
    });
    expect(result.isError).toBeFalsy();
    const req = captured[0];
    expect(req?.method).toBe("PATCH");
    expect(new URL(req?.url ?? "").pathname).toBe("/api/v1/calendar/events/evt%3Aopaque.123");
    expect(req?.body).toEqual({
      mailbox: ADDRESS,
      operation_key: "calendar-update-0001",
      expected_revision: "a".repeat(64),
      send_guest_updates: false,
      invitation_language: "es",
      location: null,
    });
  });

  test("get_calendar_availability joins days and returns slots", async () => {
    const client = await buildPair(() => ({
      object: "calendar_availability",
      mailbox: ADDRESS,
      from: "2026-08-03T00:00:00Z",
      to: "2026-08-04T00:00:00Z",
      duration_minutes: 30,
      timezone: "America/New_York",
      slots: [{ start: "2026-08-03T13:00:00.000Z", end: "2026-08-03T13:30:00.000Z" }],
    }));
    const result = await client.callTool({
      name: "shipmail_get_calendar_availability",
      arguments: {
        mailbox: ADDRESS,
        from: "2026-08-03T00:00:00Z",
        to: "2026-08-04T00:00:00Z",
        duration: 30,
        days: [1, 3, 5],
      },
    });
    expect(result.isError).toBeFalsy();
    const url = new URL(captured[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/calendar/availability");
    expect(url.searchParams.get("days")).toBe("1,3,5");
  });

  test("reads and partially updates booking branding", async () => {
    const values = {
      accent: "#2563eb",
      corners: "soft",
      show_badge: false,
      embed_allowed_sites: ["https://example.com"],
    };
    const settings = {
      object: "booking_settings",
      entitled: true,
      saved: values,
      effective: values,
    };
    const client = await buildPair(() => settings);
    try {
      const get = await client.callTool({ name: "shipmail_get_booking_settings", arguments: {} });
      const patch = await client.callTool({
        name: "shipmail_update_booking_settings",
        arguments: { show_badge: false, idempotency_key: "booking-branding" },
      });
      expect(get.structuredContent).toEqual({ booking_settings: settings });
      expect(patch.structuredContent).toEqual({ booking_settings: settings });
      expect(captured).toEqual([
        { url: "https://shipmail.to/api/v1/booking-settings", method: "GET", body: undefined },
        {
          url: "https://shipmail.to/api/v1/booking-settings",
          method: "PATCH",
          body: { show_badge: false },
        },
      ]);
    } finally {
      await client.close();
    }
  });

  test("get_booking_page_slots reads the page's slots for the window", async () => {
    const client = await buildPair(() => ({
      object: "booking_page_slots",
      booking_page_id: "bkp_1",
      timezone: "Europe/Lisbon",
      duration_minutes: 30,
      from: "2026-08-03T00:00:00.000Z",
      to: "2026-08-10T00:00:00.000Z",
      slots: [{ start: "2026-08-03T09:00:00.000Z", end: "2026-08-03T09:30:00.000Z" }],
    }));
    const result = await client.callTool({
      name: "shipmail_get_booking_page_slots",
      arguments: {
        id: "bkp_1",
        from: "2026-08-03T00:00:00Z",
        to: "2026-08-10T00:00:00Z",
        duration: 60,
      },
    });
    expect(result.isError).toBeFalsy();
    const url = new URL(captured[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/booking-pages/bkp_1/slots");
    expect(url.searchParams.get("to")).toBe("2026-08-10T00:00:00Z");
    expect(url.searchParams.get("duration")).toBe("60");
    const sc = (result.structuredContent ?? {}) as {
      booking_page_slots?: { timezone?: string };
    };
    expect(sc.booking_page_slots?.timezone).toBe("Europe/Lisbon");
  });

  test("create_booking_page POSTs to /booking-pages", async () => {
    const client = await buildPair(() => bookingPayload());
    const result = await client.callTool({
      name: "shipmail_create_booking_page",
      arguments: {
        name: "Intro",
        mailbox: ADDRESS,
        slug: "intro",
        duration_minutes: 30,
        availability_days: [1, 2, 3, 4, 5],
        window_start_minutes: 540,
        window_end_minutes: 1020,
        timezone: "America/New_York",
        conferencing_provider: "google_meet",
      },
    });
    expect(result.isError).toBeFalsy();
    expect(new URL(captured[0]?.url ?? "").pathname).toBe("/api/v1/booking-pages");
    expect(captured[0]?.body).toMatchObject({ conferencing_provider: "google_meet" });
    const sc = (result.structuredContent ?? {}) as { booking_page?: { id?: string } };
    expect(sc.booking_page?.id).toBe("bkp_1");
  });

  test("duplicate_booking_page sends overrides and returns both saved settings", async () => {
    const client = await buildPair(() => ({
      ...bookingPayload(),
      conferencing_provider: "zoom",
      zoom_meeting_summary: true,
      active: false,
      redirect_url: null,
    }));
    const overrides = {
      zoom_cloud_recording: false,
      zoom_meeting_summary: true,
      slug: "new-offer",
      redirect_url: null,
      last_bookable_date: "2027-01-05",
    };
    const result = await client.callTool({
      name: "shipmail_duplicate_booking_page",
      arguments: { id: "bkp_1", ...overrides },
    });
    expect(result.isError).toBeFalsy();
    expect(captured[0]).toMatchObject({
      method: "POST",
      url: "https://shipmail.to/api/v1/booking-pages/bkp_1/duplicate",
      body: overrides,
    });
    expect(result.structuredContent).toMatchObject({
      booking_page: {
        zoom_cloud_recording: false,
        zoom_meeting_summary: true,
        active: false,
        redirect_url: null,
        last_bookable_date: "2027-01-05",
      },
    });
  });

  test("update_booking_page clears conferencing with null", async () => {
    const client = await buildPair(() => bookingPayload());
    const result = await client.callTool({
      name: "shipmail_update_booking_page",
      arguments: { id: "bkp_1", conferencing_provider: null },
    });
    expect(result.isError).toBeFalsy();
    expect(captured[0]?.method).toBe("PATCH");
    expect(captured[0]?.body).toEqual({ conferencing_provider: null });
  });

  test("update_booking_page sends notify_host and the whole questions list", async () => {
    const client = await buildPair(() => bookingPayload());
    const questions = [
      { id: "q_company", label: "Company", type: "text", required: true },
      { label: "Phone", type: "phone" },
    ];
    const result = await client.callTool({
      name: "shipmail_update_booking_page",
      arguments: {
        id: "bkp_1",
        additional_attendees: ["alex@example.com"],
        notify_host: false,
        require_email_verification: true,
        questions,
      },
    });
    expect(result.isError).toBeFalsy();
    expect(captured[0]?.body).toEqual({
      additional_attendees: ["alex@example.com"],
      notify_host: false,
      require_email_verification: true,
      questions,
    });
    const sc = (result.structuredContent ?? {}) as {
      booking_page?: { questions?: readonly { id?: string }[] };
    };
    expect(sc.booking_page?.questions?.[0]?.id).toBe("q_company");
  });

  test("create_booking_link POSTs the ranges and an unlimited max_bookings", async () => {
    const client = await buildPair(() => bookingLinkPayload({ max_bookings: null }));
    const result = await client.callTool({
      name: "shipmail_create_booking_link",
      arguments: {
        name: "Call with Sam",
        mailbox: ADDRESS,
        duration_minutes: 30,
        timezone: "Europe/Lisbon",
        offered_ranges: [{ start: "2026-11-02T09:00:00.000Z", end: "2026-11-02T12:00:00.000Z" }],
        max_bookings: null,
      },
    });
    expect(result.isError).toBeFalsy();
    expect(captured[0]?.method).toBe("POST");
    expect(new URL(captured[0]?.url ?? "").pathname).toBe("/api/v1/booking-links");
    expect(captured[0]?.body).toMatchObject({
      offered_ranges: [{ start: "2026-11-02T09:00:00.000Z", end: "2026-11-02T12:00:00.000Z" }],
      max_bookings: null,
    });
    const sc = (result.structuredContent ?? {}) as { booking_link?: { id?: string } };
    expect(sc.booking_link?.id).toBe("bkp_link");
  });

  test("list_booking_links passes the status filter", async () => {
    const client = await buildPair(() => ({
      data: [bookingLinkPayload()],
      pagination: { next_cursor: null, has_more: false, limit: 25 },
    }));
    const result = await client.callTool({
      name: "shipmail_list_booking_links",
      arguments: { status: "open" },
    });
    expect(result.isError).toBeFalsy();
    const url = new URL(captured[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/booking-links");
    expect(url.searchParams.get("status")).toBe("open");
  });

  test("update_booking_link PATCHes only the given fields", async () => {
    const client = await buildPair(() => bookingLinkPayload({ max_bookings: 3 }));
    const result = await client.callTool({
      name: "shipmail_update_booking_link",
      arguments: { id: "bkp_link", max_bookings: 3 },
    });
    expect(result.isError).toBeFalsy();
    expect(captured[0]?.method).toBe("PATCH");
    expect(new URL(captured[0]?.url ?? "").pathname).toBe("/api/v1/booking-links/bkp_link");
    expect(captured[0]?.body).toEqual({ max_bookings: 3 });
  });

  test("revoke_booking_link POSTs to the revoke path", async () => {
    const client = await buildPair(() => bookingLinkPayload({ status: "revoked" }));
    const result = await client.callTool({
      name: "shipmail_revoke_booking_link",
      arguments: { id: "bkp_link" },
    });
    expect(result.isError).toBeFalsy();
    expect(captured[0]?.method).toBe("POST");
    expect(new URL(captured[0]?.url ?? "").pathname).toBe("/api/v1/booking-links/bkp_link/revoke");
    const sc = (result.structuredContent ?? {}) as { booking_link?: { status?: string } };
    expect(sc.booking_link?.status).toBe("revoked");
  });

  test("get_booking_link fetches one link", async () => {
    const client = await buildPair(() => bookingLinkPayload());
    const result = await client.callTool({
      name: "shipmail_get_booking_link",
      arguments: { id: "bkp_link" },
    });
    expect(result.isError).toBeFalsy();
    expect(captured[0]?.method).toBe("GET");
    expect(new URL(captured[0]?.url ?? "").pathname).toBe("/api/v1/booking-links/bkp_link");
  });

  test("delete_calendar_event issues DELETE with mailbox and returns ok", async () => {
    const client = await buildPair(() => undefined);
    const result = await client.callTool({
      name: "shipmail_delete_calendar_event",
      arguments: { id: OPAQUE_EVENT_ID, mailbox: ADDRESS },
    });
    expect(result.isError).toBeFalsy();
    const req = captured[0];
    expect(req?.method).toBe("DELETE");
    const url = new URL(req?.url ?? "");
    expect(url.pathname).toBe("/api/v1/calendar/events/evt%3Aopaque.123");
    expect(url.searchParams.get("mailbox")).toBe(ADDRESS);
  });
});

test("list_bookings reads booking records with calendar filters", async () => {
  const client = await buildPair(() => ({
    data: [],
    pagination: { next_cursor: null, has_more: false, limit: 25 },
  }));
  const result = await client.callTool({
    name: "shipmail_list_bookings",
    arguments: { booking_page_id: "bkp_123", status: "cancelled", limit: 25 },
  });
  const request = captured.at(-1);
  expect(request?.method).toBe("GET");
  const url = new URL(request?.url ?? "");
  expect(url.pathname).toBe("/api/v1/bookings");
  expect(url.searchParams.get("booking_page_id")).toBe("bkp_123");
  expect(url.searchParams.get("status")).toBe("cancelled");
  expect(result.isError).not.toBe(true);
});
