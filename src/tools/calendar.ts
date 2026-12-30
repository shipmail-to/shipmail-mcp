import {
  acknowledgmentOutputSchema,
  calendarAvailabilityInputSchema,
  calendarAvailabilityOutputSchema,
  calendarEventMutationOutputSchema,
  calendarEventOutputSchema,
  calendarEventsOutputSchema,
  calendarsOutputSchema,
  createCalendarEventInputSchema,
  deleteCalendarEventInputSchema,
  getCalendarEventInputSchema,
  listCalendarEventsInputSchema,
  listCalendarsInputSchema,
  updateCalendarEventInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerCalendarTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_calendars",
    title: "List Calendars",
    description:
      "List a mailbox's calendars, then its owner's read-only subscribed calendars (xcal_), shown only when acting for the owner.",
    inputSchema: listCalendarsInputSchema,
    outputSchema: calendarsOutputSchema,
    run: async (args) => client.calendar.listCalendars({ mailbox: args.mailbox }),
  });

  defineTool({
    name: "shipmail_list_calendar_events",
    title: "List Calendar Events",
    description:
      "List a mailbox's calendar events in a range. expand true returns recurring instances; with q, every occurrence of a matching series. An xcal_ calendar_id lists that subscribed calendar's read-only events.",
    inputSchema: listCalendarEventsInputSchema,
    outputSchema: calendarEventsOutputSchema,
    run: async (args) => client.calendar.events.list(args),
  });

  defineTool({
    name: "shipmail_get_calendar_event",
    title: "Get Calendar Event",
    description: "Fetch a calendar event, including an xevt_ event of a subscribed calendar.",
    inputSchema: getCalendarEventInputSchema,
    outputSchema: calendarEventOutputSchema,
    run: async (args) => ({
      event: await client.calendar.events.get(args.id, { mailbox: args.mailbox }),
    }),
  });

  defineTool({
    name: "shipmail_create_calendar_event",
    title: "Create Calendar Event",
    description:
      "Create an event on a mailbox's calendar. start is local time in timezone. A repeating event cannot outlast the gap to its next occurrence.",
    inputSchema: createCalendarEventInputSchema,
    outputSchema: calendarEventMutationOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      event: await client.calendar.events.create(stripIdempotencyKey(args), mutationOptions(args)),
    }),
  });

  defineTool({
    name: "shipmail_update_calendar_event",
    title: "Update Calendar Event",
    description:
      "Update a calendar event series. Expanded occurrence ids are refused: take the series id from a list without expand. An xevt_ event of a subscribed calendar accepts only free_busy_status: free stops it blocking the owner's time, busy makes it block. Omitted fields stay; null clears an optional field. A repeating event cannot outlast the gap to its next occurrence.",
    inputSchema: updateCalendarEventInputSchema,
    outputSchema: calendarEventMutationOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, idempotency_key: _key, ...params } = args;
      return { event: await client.calendar.events.update(id, params, mutationOptions(args)) };
    },
  });

  defineTool({
    name: "shipmail_delete_calendar_event",
    title: "Delete Calendar Event",
    description:
      "Delete a calendar event series. Read-only events and expanded occurrence ids are refused: take the series id from a list without expand.",
    inputSchema: deleteCalendarEventInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      await client.calendar.events.delete(args.id, { mailbox: args.mailbox });
      return { result: { ok: true, id: args.id } };
    },
  });

  defineTool({
    name: "shipmail_get_calendar_availability",
    title: "Get Calendar Availability",
    description:
      "Open meeting slots for one mailbox, from its calendar and its owner's subscribed calendars. Not a free/busy lookup for others.",
    inputSchema: calendarAvailabilityInputSchema,
    outputSchema: calendarAvailabilityOutputSchema,
    run: async (args) => ({
      availability: await client.calendar.availability(args),
    }),
  });
}
