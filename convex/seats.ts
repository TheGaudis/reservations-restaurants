import type { Doc, Id } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";

/** The bookings of a service that hold seats: every count shown or checked is a sum over these. */
export async function activeBookings(
  ctx: QueryCtx,
  serviceId: Id<"services">,
): Promise<Doc<"bookings">[]> {
  const bookings = await ctx.db
    .query("bookings")
    .withIndex("by_service", (q) => q.eq("serviceId", serviceId))
    .collect();
  return bookings.filter((booking) => booking.status === "active");
}

/**
 * Seats taken on a service: the sum of its active bookings. Nothing stores it, so it cannot drift from them.
 * A mutation that calls it before writing a booking is retried when another booking of the service lands first,
 * which is what keeps two simultaneous bookings within the capacity.
 */
export async function seatsBooked(ctx: QueryCtx, serviceId: Id<"services">): Promise<number> {
  const bookings = await activeBookings(ctx, serviceId);
  return bookings.reduce((seats, booking) => seats + booking.detail.seats, 0);
}
