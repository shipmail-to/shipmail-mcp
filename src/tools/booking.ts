import {
  acknowledgmentOutputSchema,
  bookingLinkByIdInputSchema,
  bookingLinkOutputSchema,
  bookingLinksOutputSchema,
  bookingPageByIdInputSchema,
  bookingPageOutputSchema,
  bookingPageSlotsOutputSchema,
  bookingPagesOutputSchema,
  bookingSettingsOutputSchema,
  bookingsOutputSchema,
  createBookingLinkInputSchema,
  createBookingPageInputSchema,
  duplicateBookingPageInputSchema,
  getBookingPageSlotsInputSchema,
  listBookingLinksInputSchema,
  listBookingPagesInputSchema,
  listBookingsInputSchema,
  revokeBookingLinkInputSchema,
  updateBookingLinkInputSchema,
  updateBookingPageInputSchema,
  updateBookingSettingsInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { strictEmptyInputSchema } from "./empty-input.js";
import { mutationOptions, stripIdempotencyKey } from "./idempotency.js";

export function registerBookingSettingsTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_get_booking_settings",
    title: "Get Booking Settings",
    description:
      "Read the organization's booking branding and embed sites, and what its pages apply. A domain theme overrides it on that domain's pages.",
    inputSchema: strictEmptyInputSchema,
    outputSchema: bookingSettingsOutputSchema,
    run: async () => ({
      booking_settings: await client.bookingSettings.get(),
    }),
  });

  defineTool({
    name: "shipmail_update_booking_settings",
    title: "Update Booking Settings",
    description:
      "Update organization booking branding and embed sites (Owner or Admin). Without a paid plan or trial, a new theme, embed sites and hiding the badge are refused. All fields save or none.",
    inputSchema: updateBookingSettingsInputSchema,
    outputSchema: bookingSettingsOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      booking_settings: await client.bookingSettings.update(
        stripIdempotencyKey(args),
        mutationOptions(args),
      ),
    }),
  });
}

export function registerBookingTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_bookings",
    title: "List Bookings",
    description: "List bookings with guest answers, by start time.",
    inputSchema: listBookingsInputSchema,
    outputSchema: bookingsOutputSchema,
    run: (args) => client.bookings.list(args),
  });

  defineTool({
    name: "shipmail_list_booking_pages",
    title: "List Booking Pages",
    description: "List booking pages.",
    inputSchema: listBookingPagesInputSchema,
    outputSchema: bookingPagesOutputSchema,
    run: async (args) => client.bookingPages.list(args),
  });

  defineTool({
    name: "shipmail_get_booking_page",
    title: "Get Booking Page",
    description: "Fetch a booking page.",
    inputSchema: bookingPageByIdInputSchema,
    outputSchema: bookingPageOutputSchema,
    run: async ({ id }) => ({
      booking_page: await client.bookingPages.get(id),
    }),
  });

  defineTool({
    name: "shipmail_get_booking_page_slots",
    title: "Get Booking Page Slots",
    description: "Open slots under booking page rules, in UTC.",
    inputSchema: getBookingPageSlotsInputSchema,
    outputSchema: bookingPageSlotsOutputSchema,
    run: async ({ id, from, to, duration }) => ({
      booking_page_slots: await client.bookingPages.slots(id, { from, to, duration }),
    }),
  });

  defineTool({
    name: "shipmail_create_booking_page",
    title: "Create Booking Page",
    description:
      "Provide weekly_hours or supply availability_days with both window fields. Use minutes from midnight.",
    inputSchema: createBookingPageInputSchema,
    outputSchema: bookingPageOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      booking_page: await client.bookingPages.create(
        stripIdempotencyKey(args),
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_duplicate_booking_page",
    title: "Duplicate Booking Page",
    description:
      "Create a paused copy on the same mailbox. Name and slug are generated if omitted. Other settings carry over unless overridden.",
    inputSchema: duplicateBookingPageInputSchema,
    outputSchema: bookingPageOutputSchema,
    idempotentHint: false,
    run: async (args) => {
      const { id, idempotency_key: _key, ...params } = args;
      return {
        booking_page: await client.bookingPages.duplicate(id, params, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_update_booking_page",
    title: "Update Booking Page",
    description:
      "Update at least one field. Arrays replace existing lists. Use minutes from midnight. Null clears optional settings.",
    inputSchema: updateBookingPageInputSchema,
    outputSchema: bookingPageOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, idempotency_key: _key, ...params } = args;
      return {
        booking_page: await client.bookingPages.update(id, params, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_delete_booking_page",
    title: "Delete Booking Page",
    description: "Delete a booking page.",
    inputSchema: bookingPageByIdInputSchema,
    outputSchema: acknowledgmentOutputSchema,
    idempotentHint: true,
    run: async ({ id }) => {
      await client.bookingPages.delete(id);
      return { result: { ok: true, id } };
    },
  });

  defineTool({
    name: "shipmail_list_booking_links",
    title: "List Booking Links",
    description: "List one-off booking links, newest first.",
    inputSchema: listBookingLinksInputSchema,
    outputSchema: bookingLinksOutputSchema,
    run: async (args) => client.bookingLinks.list(args),
  });

  defineTool({
    name: "shipmail_get_booking_link",
    title: "Get Booking Link",
    description: "Fetch a one-off booking link.",
    inputSchema: bookingLinkByIdInputSchema,
    outputSchema: bookingLinkOutputSchema,
    run: async ({ id }) => ({
      booking_link: await client.bookingLinks.get(id),
    }),
  });

  defineTool({
    name: "shipmail_create_booking_link",
    title: "Create Booking Link",
    description:
      "Create a one-off booking link for one mailbox, only when the user asked. Share the returned url.",
    inputSchema: createBookingLinkInputSchema,
    outputSchema: bookingLinkOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      booking_link: await client.bookingLinks.create(
        stripIdempotencyKey(args),
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_update_booking_link",
    title: "Update Booking Link",
    description: "Update a one-off booking link that is not revoked, with at least one field.",
    inputSchema: updateBookingLinkInputSchema,
    outputSchema: bookingLinkOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const { id, idempotency_key: _key, ...params } = args;
      return {
        booking_link: await client.bookingLinks.update(id, params, mutationOptions(args)),
      };
    },
  });

  defineTool({
    name: "shipmail_revoke_booking_link",
    title: "Revoke Booking Link",
    description:
      "Revoke a one-off booking link, only when the user asked. Permanent; existing bookings stay.",
    inputSchema: revokeBookingLinkInputSchema,
    outputSchema: bookingLinkOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      booking_link: await client.bookingLinks.revoke(args.id, mutationOptions(args)),
    }),
  });
}
