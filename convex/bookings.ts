import { ConvexError, v, type Infer } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel.js";
import type { MutationCtx } from "./_generated/server.js";
import { userMutation, userQuery } from "./functions.ts";
import { prices } from "./schema.ts";

// Bookings of a `menu` service. A booking counts people by price; the service's `seatsBooked` is read and written
// in the same transaction as the booking, so two simultaneous bookings never exceed the capacity.

const OBSERVATION_MAX_LENGTH = 300;

/** Data of the `ConvexError` a refused booking throws; the form shows a sentence per `code`. */
export type BookingError =
  | { code: "serviceNotFound" | "bookingNotFound" }
  | { code: "serviceCancelled" }
  | { code: "notAMenuService" }
  | { code: "tooLate" }
  | { code: "alreadyBooked" }
  | { code: "profileIncomplete" }
  | { code: "invalidGuests" }
  | { code: "observationTooLong" }
  | { code: "full"; remaining: number };

function refuse(error: BookingError): never {
  throw new ConvexError<BookingError>(error);
}

const guests = v.object({ students: v.number(), staff: v.number(), externals: v.number() });

type Guests = Infer<typeof guests>;
type MenuService = Doc<"services"> & { detail: { mode: "menu" } };
type Ctx = MutationCtx & { user: Doc<"users"> };

function seatsOf(counts: Guests): number {
  const values = [counts.students, counts.staff, counts.externals];
  if (values.some((count) => !Number.isInteger(count) || count < 0))
    refuse({ code: "invalidGuests" });
  const seats = counts.students + counts.staff + counts.externals;
  if (seats < 1) refuse({ code: "invalidGuests" });
  return seats;
}

/** Total in cents at the prices the service copied when it opened; none for a service imported without prices. */
function totalOf(
  counts: Guests,
  servicePrices: Infer<typeof prices> | undefined,
): number | undefined {
  if (servicePrices === undefined) return undefined;
  return (
    counts.students * servicePrices.student +
    counts.staff * servicePrices.staff +
    counts.externals * servicePrices.external
  );
}

function observationOf(text: string): string {
  const observation = text.trim();
  if (observation.length > OBSERVATION_MAX_LENGTH) refuse({ code: "observationTooLong" });
  return observation;
}

/** The service a user may still write a booking on: open, in `menu` mode, and before its cutoff unless staff. */
async function writableService(ctx: Ctx, serviceId: Id<"services">): Promise<MenuService> {
  const service = await ctx.db.get("services", serviceId);
  if (service === null) refuse({ code: "serviceNotFound" });
  if (service.status === "cancelled") refuse({ code: "serviceCancelled" });
  if (service.detail.mode !== "menu") refuse({ code: "notAMenuService" });
  if (ctx.user.role === "user" && Date.now() >= service.closesAt) refuse({ code: "tooLate" });
  return { ...service, detail: service.detail };
}

/** Takes `delta` seats (negative: frees them). Capacity applies to everyone, staff included. */
async function takeSeats(ctx: Ctx, service: MenuService, delta: number): Promise<void> {
  const { capacity, seatsBooked } = service.detail;
  if (delta > 0 && seatsBooked + delta > capacity) {
    refuse({ code: "full", remaining: Math.max(0, capacity - seatsBooked) });
  }
  await ctx.db.patch("services", service._id, {
    detail: { ...service.detail, seatsBooked: Math.max(0, seatsBooked + delta) },
  });
}

async function ownActiveBooking(
  ctx: Ctx,
  serviceId: Id<"services">,
): Promise<(Doc<"bookings"> & { detail: { mode: "menu" } }) | null> {
  const mine = await ctx.db
    .query("bookings")
    .withIndex("by_user", (q) => q.eq("userId", ctx.user._id))
    .collect();
  const booking = mine.find(
    (candidate) => candidate.serviceId === serviceId && candidate.status === "active",
  );
  if (booking === undefined) return null;
  if (booking.detail.mode !== "menu") refuse({ code: "notAMenuService" });
  return { ...booking, detail: booking.detail };
}

/** Books seats on a `menu` service for the caller, under the name and class of their profile. */
export const book = userMutation({
  args: { serviceId: v.id("services"), guests, observation: v.string() },
  handler: async (ctx, args) => {
    const seats = seatsOf(args.guests);
    const observation = observationOf(args.observation);
    if (ctx.user.name === "") refuse({ code: "profileIncomplete" });
    const service = await writableService(ctx, args.serviceId);
    if ((await ownActiveBooking(ctx, service._id)) !== null) refuse({ code: "alreadyBooked" });
    await takeSeats(ctx, service, seats);
    const total = totalOf(args.guests, service.detail.prices);
    return await ctx.db.insert("bookings", {
      serviceId: service._id,
      userId: ctx.user._id,
      createdBy: ctx.user._id,
      name: ctx.user.name,
      className: ctx.user.className ?? "",
      contact: ctx.user.email,
      observation,
      status: "active",
      detail: { mode: "menu", seats, guests: args.guests },
      ...(total === undefined ? {} : { total }),
    });
  },
});

/** Changes the people and the observation of the caller's booking on a service. */
export const update = userMutation({
  args: { serviceId: v.id("services"), guests, observation: v.string() },
  handler: async (ctx, args) => {
    const seats = seatsOf(args.guests);
    const observation = observationOf(args.observation);
    const service = await writableService(ctx, args.serviceId);
    const booking = await ownActiveBooking(ctx, service._id);
    if (booking === null) refuse({ code: "bookingNotFound" });
    await takeSeats(ctx, service, seats - booking.detail.seats);
    const total = totalOf(args.guests, service.detail.prices);
    await ctx.db.patch("bookings", booking._id, {
      observation,
      detail: { mode: "menu", seats, guests: args.guests },
      ...(total === undefined ? {} : { total }),
    });
    return null;
  },
});

/** Cancels the caller's booking on a service and frees its seats. The booking stays, marked cancelled. */
export const cancel = userMutation({
  args: { serviceId: v.id("services") },
  handler: async (ctx, args) => {
    const service = await writableService(ctx, args.serviceId);
    const booking = await ownActiveBooking(ctx, service._id);
    if (booking === null) refuse({ code: "bookingNotFound" });
    await takeSeats(ctx, service, -booking.detail.seats);
    await ctx.db.patch("bookings", booking._id, { status: "cancelled" });
    return null;
  },
});

/**
 * The caller's own bookings, cancelled ones included, each with what the lists and the booking page show of its
 * service. Most recent service first.
 */
export const mine = userQuery({
  args: {},
  handler: async (ctx) => {
    const bookings = await ctx.db
      .query("bookings")
      .withIndex("by_user", (q) => q.eq("userId", ctx.user._id))
      .collect();
    const rows = await Promise.all(
      bookings.map(async (booking) => {
        const service = await ctx.db.get("services", booking.serviceId);
        if (service === null) return null;
        const restaurant = await ctx.db.get("restaurants", service.restaurantId);
        if (restaurant === null) return null;
        return {
          id: booking._id,
          status: booking.status,
          observation: booking.observation,
          total: booking.total ?? null,
          detail:
            booking.detail.mode === "menu"
              ? {
                  mode: "menu" as const,
                  seats: booking.detail.seats,
                  guests: booking.detail.guests ?? null,
                }
              : { mode: "items" as const },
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
