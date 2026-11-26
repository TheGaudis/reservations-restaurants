import { v } from "convex/values";

import { parisDate, parisHour, parisInstant } from "../src/domain/paris.ts";
import { internalMutation } from "./_generated/server.js";
import { notifyBooking } from "./notifications.ts";

/**
 * Paris hour, the day before a service, at which its reminders leave. Provisional: Florian may prefer the morning
 * of the service.
 */
export const REMINDER_HOUR = 17;

/** The Paris day after the instant `now`. Noon keeps clear of the clock changes. */
function tomorrowOf(now: number): string {
  return parisDate(parisInstant(parisDate(now), 12) + 24 * 3600 * 1000);
}

/**
 * Emails a reminder to each account with an active booking on an open service of tomorrow, Paris time. Run by
 * `crons.ts` at two UTC hours, one of which is `REMINDER_HOUR` in Paris whatever the season: the other run finds
 * another hour and does nothing. A service is marked once its reminders are sent, so a late or repeated run never
 * sends them twice. Only tomorrow's services: nothing older is ever caught up. Answers how many emails it asked for.
 */
export const send = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx): Promise<number> => {
    const now = Date.now();
    if (parisHour(now) !== REMINDER_HOUR) return 0;
    const tomorrow = tomorrowOf(now);
    let sent = 0;
    for (const restaurant of await ctx.db.query("restaurants").collect()) {
      const service = await ctx.db
        .query("services")
        .withIndex("by_restaurant_date", (q) =>
          q.eq("restaurantId", restaurant._id).eq("date", tomorrow),
        )
        .first();
      if (service === null || service.status !== "open" || service.remindedAt !== undefined) {
        continue;
      }
      const bookings = await ctx.db
        .query("bookings")
        .withIndex("by_service", (q) => q.eq("serviceId", service._id))
        .collect();
      for (const booking of bookings) {
        if (booking.status !== "active" || booking.userId === undefined) continue;
        await notifyBooking(ctx, booking, service, "reminder");
        sent += 1;
      }
      await ctx.db.patch("services", service._id, { remindedAt: now });
    }
    return sent;
  },
});
