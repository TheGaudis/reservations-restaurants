import { v } from "convex/values";

import { internalMutation } from "./_generated/server.js";
import { removeAccount } from "./users.ts";

// Cleans up after the E2E tests, which run against a developer's local backend and would otherwise fill it. It
// only ever touches what is recognisably test data: accounts of the test domain and services dated in a far
// century. Internal: run from the CLI by `e2e/global-setup.ts`.

/** Domain of the addresses the E2E tests sign up with. */
const TEST_DOMAIN = "@e2e.example";
/** The E2E tests open their days from this year on. */
const TEST_YEAR = "2900";

/** Deletes the E2E accounts, the far-future services, and the bookings and dishes of both. */
export const purge = internalMutation({
  args: {},
  returns: v.object({ users: v.number(), services: v.number(), bookings: v.number() }),
  handler: async (ctx) => {
    const users = (await ctx.db.query("users").collect()).filter((user) =>
      user.email.endsWith(TEST_DOMAIN),
    );
    const services = (await ctx.db.query("services").collect()).filter(
      (service) => service.date >= TEST_YEAR,
    );
    let bookings = 0;
    for (const service of services) {
      const ofService = await ctx.db
        .query("bookings")
        .withIndex("by_service", (q) => q.eq("serviceId", service._id))
        .collect();
      for (const booking of ofService) await ctx.db.delete("bookings", booking._id);
      bookings += ofService.length;
      const items = await ctx.db
        .query("items")
        .withIndex("by_service", (q) => q.eq("serviceId", service._id))
        .collect();
      for (const item of items) await ctx.db.delete("items", item._id);
      await ctx.db.delete("services", service._id);
    }
    for (const user of users) {
      const ofUser = await ctx.db
        .query("bookings")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .collect();
      for (const booking of ofUser) {
        // A booking on a real service: give its seats back before it goes.
        const service = await ctx.db.get("services", booking.serviceId);
        if (
          service !== null &&
          booking.status === "active" &&
          service.detail.mode === "menu" &&
          booking.detail.mode === "menu"
        ) {
          await ctx.db.patch("services", service._id, {
            detail: {
              ...service.detail,
              seatsBooked: Math.max(0, service.detail.seatsBooked - booking.detail.seats),
            },
          });
        }
        await ctx.db.delete("bookings", booking._id);
      }
      bookings += ofUser.length;
      await removeAccount(ctx, user._id);
    }
    return { users: users.length, services: services.length, bookings };
  },
});
