import { v } from "convex/values";

import type { Id } from "./_generated/dataModel.js";
import { activeBookingOf, notifyWritten, observationOf } from "./bookings.ts";
import { staffMutationTwins } from "./functions.ts";
import { lineInput, writableItemsService, writtenLines, type OrderError } from "./orders.ts";
import {
  bookableAccount,
  byOther,
  changeableBooking,
  refuseStaff,
  typedIdentity,
  typedPerson,
  type StaffBookingError,
} from "./staffBookings.ts";
import { telemetrySession, track } from "./telemetry.ts";

// Orders staff write for other people on a takeaway day: a typed name or an account, as for a booking of seats
// (`staffBookings.ts`). The cutoff does not apply to staff; the stock does, read in the same transaction as the
// write. Staff cancel an order with `staffBookings.cancel`.

/** Data of the `ConvexError` a refused staff order throws: those of an order, and those of the person. */
export type StaffOrderError = StaffBookingError | OrderError;

/**
 * Adds an order for someone else, after the cutoff too: `for` is either an account, which keeps one active order
 * per day, or a typed name. Each line copies its item's price, as for one's own order.
 */
export const [add, agentAdd] = staffMutationTwins({
  args: {
    serviceId: v.id("services"),
    for: v.union(v.object({ account: v.id("users") }), typedPerson),
    lines: v.array(lineInput),
    observation: v.string(),
    session: telemetrySession,
  },
  returns: v.id("bookings"),
  handler: async (ctx, args) => {
    const observation = observationOf(args.observation);
    const service = await writableItemsService(ctx, args.serviceId);
    let person: { userId: Id<"users"> } | { name: string; className?: string };
    if ("account" in args.for) {
      const account = await bookableAccount(ctx, args.for.account);
      if ((await activeBookingOf(ctx, service._id, account._id)) !== null) {
        refuseStaff({ code: "accountAlreadyBooked" });
      }
      person = { userId: account._id };
    } else {
      person = typedIdentity(args.for);
    }
    const { lines, total } = await writtenLines(ctx, service, args.lines, null);
    const bookingId = await ctx.db.insert("bookings", {
      serviceId: service._id,
      ...person,
      observation,
      status: "active",
      detail: { mode: "items", lines },
      total,
    });
    if ("userId" in person && byOther(ctx, person)) {
      await notifyWritten(ctx, bookingId, service, "addedByStaff");
    }
    await track(
      ctx,
      "staff_order_added",
      {
        date: service.date,
        total,
        forAccount: "userId" in person,
      },
      args.session,
    );
    return bookingId;
  },
});

/**
 * Changes anyone's order: its lines, its remark, and for an order without an account the typed name and class
 * (`typed`). An item it held keeps its price; an item added takes its price of now.
 */
export const [update, agentUpdate] = staffMutationTwins({
  args: {
    bookingId: v.id("bookings"),
    lines: v.array(lineInput),
    observation: v.string(),
    typed: v.optional(typedPerson),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const observation = observationOf(args.observation);
    const { booking, service } = await changeableBooking(ctx, args.bookingId);
    if (service.detail.mode !== "items") refuseStaff({ code: "wrongMode" });
    let identity: { name: string; className: string | undefined } | null = null;
    if (args.typed !== undefined) {
      if (booking.userId !== undefined) refuseStaff({ code: "identityFromAccount" });
      const typed = typedIdentity(args.typed);
      // An emptied class removes the field.
      identity = { name: typed.name, className: typed.className };
    }
    const { lines, total } = await writtenLines(ctx, service, args.lines, booking);
    await ctx.db.patch("bookings", booking._id, {
      ...identity,
      observation,
      detail: { mode: "items", lines },
      total,
    });
    if (byOther(ctx, booking)) await notifyWritten(ctx, booking._id, service, "changedByStaff");
    return null;
  },
});
