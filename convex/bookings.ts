import { ConvexError, v, type Infer } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel.js";
import type { MutationCtx } from "./_generated/server.js";
import { isStaff } from "./access.ts";
import { userMutationTwins, userQueryTwins } from "./functions.ts";
import { notifyBooking, type Notice } from "./notifications.ts";
import { guests, prices } from "./schema.ts";
import { menuBookingDetail, menuOf, orderLinesView, orderLineView, seatsBooked } from "./seats.ts";
import { telemetrySession, track } from "./telemetry.ts";

// A booking counts people by price. The mutation that writes one first reads the seats the service's active
// bookings take, in the same transaction, so two simultaneous bookings never exceed the capacity. The helpers below
// are shared with the bookings staff write for other people (`staffBookings.ts`).

const OBSERVATION_MAX_LENGTH = 300;

/** Data of the `ConvexError` a refused booking throws; the form shows a sentence per `code`. */
export type BookingError =
  | { code: "serviceNotFound" | "bookingNotFound" }
  | { code: "serviceCancelled" }
  | { code: "wrongMode" }
  | { code: "tooLate" }
  | { code: "alreadyBooked" }
  | { code: "profileIncomplete" }
  | { code: "invalidGuests" }
  | { code: "observationTooLong" }
  | { code: "full"; remaining: number };

export function refuse(error: BookingError): never {
  throw new ConvexError<BookingError>(error);
}

type Guests = Infer<typeof guests>;
export type Ctx = MutationCtx & { user: Doc<"users"> };

export function seatsOf(counts: Guests): number {
  const values = [counts.students, counts.staff, counts.externals];
  if (values.some((count) => !Number.isInteger(count) || count < 0))
    refuse({ code: "invalidGuests" });
  const seats = counts.students + counts.staff + counts.externals;
  if (seats < 1) refuse({ code: "invalidGuests" });
  return seats;
}

/** Total in cents at the prices the service copied when it opened. */
export function totalOf(counts: Guests, servicePrices: Infer<typeof prices>): number {
  return (
    counts.students * servicePrices.student +
    counts.staff * servicePrices.staff +
    counts.externals * servicePrices.external
  );
}

export function observationOf(text: string): string {
  const observation = text.trim();
  if (observation.length > OBSERVATION_MAX_LENGTH) refuse({ code: "observationTooLong" });
  return observation;
}

/**
 * The service a user may still write a booking on: open, and before its cutoff unless staff. Every mutation that
 * writes a booking or an order goes through here. A draft does not exist for a booking, staff's included.
 */
export async function writableService(
  ctx: Ctx,
  serviceId: Id<"services">,
): Promise<Doc<"services">> {
  const service = await ctx.db.get("services", serviceId);
  if (service === null || service.status === "draft") refuse({ code: "serviceNotFound" });
  if (service.status === "cancelled") refuse({ code: "serviceCancelled" });
  if (!isStaff(ctx.user) && Date.now() >= service.closesAt) refuse({ code: "tooLate" });
  return service;
}

/** A `menu` service a user may still book on, and what it offers. A takeaway day takes orders instead. */
export async function writableMenuService(ctx: Ctx, serviceId: Id<"services">) {
  const service = await writableService(ctx, serviceId);
  const menu = menuOf(service);
  if (menu === null) refuse({ code: "wrongMode" });
  return { service, menu };
}

/** Refuses when the service has no room for `extra` more seats. Capacity applies to everyone, staff included. */
export async function requireRoom(
  ctx: Ctx,
  service: Doc<"services">,
  capacity: number,
  extra: number,
): Promise<void> {
  if (extra <= 0) return;
  const remaining = capacity - (await seatsBooked(ctx, service._id));
  if (extra > remaining) refuse({ code: "full", remaining: Math.max(0, remaining) });
}

/** Emails the account of a booking just written, as it now stands (`notifications.ts`). */
export async function notifyWritten(
  ctx: MutationCtx,
  bookingId: Id<"bookings">,
  service: Doc<"services">,
  notice: Notice,
): Promise<void> {
  const booking = await ctx.db.get("bookings", bookingId);
  if (booking !== null) await notifyBooking(ctx, booking, service, notice);
}

/** The active booking of the account `userId` on a service: there is at most one. */
export async function activeBookingOf(
  ctx: MutationCtx,
  serviceId: Id<"services">,
  userId: Id<"users">,
): Promise<Doc<"bookings"> | null> {
  const theirs = await ctx.db
    .query("bookings")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  const booking = theirs.find(
    (candidate) => candidate.serviceId === serviceId && candidate.status === "active",
  );
  return booking ?? null;
}

function ownActiveBooking(ctx: Ctx, serviceId: Id<"services">): Promise<Doc<"bookings"> | null> {
  return activeBookingOf(ctx, serviceId, ctx.user._id);
}

/** Books seats on a service for the caller. The profile must have a name: staff read it on their lists. */
export const [book, agentBook] = userMutationTwins({
  args: {
    serviceId: v.id("services"),
    guests,
    observation: v.string(),
    session: telemetrySession,
  },
  returns: v.id("bookings"),
  handler: async (ctx, args) => {
    const seats = seatsOf(args.guests);
    const observation = observationOf(args.observation);
    if (ctx.user.name === "") refuse({ code: "profileIncomplete" });
    const { service, menu } = await writableMenuService(ctx, args.serviceId);
    if ((await ownActiveBooking(ctx, service._id)) !== null) refuse({ code: "alreadyBooked" });
    await requireRoom(ctx, service, menu.capacity, seats);
    const bookingId = await ctx.db.insert("bookings", {
      serviceId: service._id,
      userId: ctx.user._id,
      observation,
      status: "active",
      detail: { mode: "menu", seats, guests: args.guests },
      total: totalOf(args.guests, menu.prices),
    });
    await notifyWritten(ctx, bookingId, service, "confirmed");
    await track(ctx, "booking_made", { date: service.date, seats }, args.session);
    return bookingId;
  },
});

/** Changes the people and the observation of the caller's booking on a service. */
export const [update, agentUpdate] = userMutationTwins({
  args: {
    serviceId: v.id("services"),
    guests,
    observation: v.string(),
    session: telemetrySession,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const seats = seatsOf(args.guests);
    const observation = observationOf(args.observation);
    const { service, menu } = await writableMenuService(ctx, args.serviceId);
    const booking = await ownActiveBooking(ctx, service._id);
    if (booking === null) refuse({ code: "bookingNotFound" });
    await requireRoom(ctx, service, menu.capacity, seats - menuBookingDetail(booking).seats);
    await ctx.db.patch("bookings", booking._id, {
      observation,
      detail: { mode: "menu", seats, guests: args.guests },
      total: totalOf(args.guests, menu.prices),
    });
    await track(ctx, "booking_changed", { date: service.date, seats }, args.session);
    return null;
  },
});

/** Cancels the caller's booking on a service and frees its seats. The booking stays, marked cancelled. */
export const [cancel, agentCancel] = userMutationTwins({
  args: { serviceId: v.id("services"), session: telemetrySession },
  returns: v.null(),
  handler: async (ctx, args) => {
    const service = await writableService(ctx, args.serviceId);
    const booking = await ownActiveBooking(ctx, service._id);
    if (booking === null) refuse({ code: "bookingNotFound" });
    await ctx.db.patch("bookings", booking._id, { status: "cancelled" });
    await track(
      ctx,
      "booking_cancelled",
      {
        date: service.date,
        mode: booking.detail.mode,
      },
      args.session,
    );
    return null;
  },
});

/**
 * The caller's own bookings, cancelled ones included, each with what the lists and the booking page show of its
 * service. Most recent service first.
 */
/** One booking of the caller, as their lists and the booking page show it. */
export const myBooking = v.object({
  id: v.id("bookings"),
  status: v.union(v.literal("active"), v.literal("cancelled")),
  observation: v.string(),
  total: v.number(),
  detail: v.union(
    v.object({ mode: v.literal("menu"), seats: v.number(), guests }),
    v.object({ mode: v.literal("items"), lines: v.array(orderLineView) }),
  ),
  service: v.object({
    id: v.id("services"),
    restaurant: v.string(),
    restaurantName: v.string(),
    date: v.string(),
    status: v.union(v.literal("open"), v.literal("cancelled")),
    closesAt: v.number(),
  }),
});

export const [mine, agentMine] = userQueryTwins({
  args: {},
  returns: v.array(myBooking),
  handler: async (ctx) => {
    const bookings = await ctx.db
      .query("bookings")
      .withIndex("by_user", (q) => q.eq("userId", ctx.user._id))
      .collect();
    const rows = await Promise.all(
      bookings.map(async (booking) => {
        const service = await ctx.db.get("services", booking.serviceId);
        // No booking points at a draft; checked anyway, since a draft must never reach a user.
        if (service === null || service.status === "draft") return null;
        const restaurant = await ctx.db.get("restaurants", service.restaurantId);
        if (restaurant === null) return null;
        return {
          id: booking._id,
          status: booking.status,
          observation: booking.observation,
          total: booking.total,
          detail:
            booking.detail.mode === "menu"
              ? {
                  mode: "menu" as const,
                  seats: booking.detail.seats,
                  guests: booking.detail.guests,
                }
              : { mode: "items" as const, lines: await orderLinesView(ctx, booking.detail.lines) },
          service: {
            id: service._id,
            restaurant: restaurant.slug,
            restaurantName: restaurant.name,
            date: service.date,
            status: service.status,
            closesAt: service.closesAt,
          },
        };
      }),
    );
    return rows
      .filter((row) => row !== null)
      .toSorted((a, b) => b.service.date.localeCompare(a.service.date));
  },
});
