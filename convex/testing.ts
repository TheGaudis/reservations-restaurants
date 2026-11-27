import { v } from "convex/values";

import { parisInstant } from "../src/domain/paris.ts";
import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server.js";
import type { MutationCtx } from "./_generated/server.js";
import { role } from "./schema.ts";
import { itemsOf, portionsOrdered } from "./seats.ts";
import { insertTakeawayDay } from "./seed.ts";
import { removeAccount } from "./users.ts";

// Test data of the E2E tests and of `pnpm ux:walk`, which run against a developer's local backend, and its
// cleaning. Only ever touches what is recognisably test data: accounts of the test domain and services dated in a
// far century. Internal: run from the CLI.

/** Domain of the addresses the E2E tests sign up with. */
const TEST_DOMAIN = "@e2e.example";
/** The E2E tests open their days from this year on. */
const TEST_YEAR = "2900";

/** Deletes the E2E accounts, the far-future services, and the bookings of both. */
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
      for (const booking of ofUser) await ctx.db.delete("bookings", booking._id);
      bookings += ofUser.length;
      await removeAccount(ctx, user._id);
    }
    return { users: users.length, services: services.length, bookings };
  },
});

/**
 * A confirmed account of the test domain, with a name, that nobody can sign in to: what an admin sees in the list
 * of accounts, without a sign-up (each sign-up counts against the rate limit of Convex Auth). An address already
 * taken returns its account unchanged: a script can run again.
 */
export const addAccount = internalMutation({
  args: { email: v.string(), name: v.string(), role: v.optional(role) },
  returns: v.id("users"),
  handler: async (ctx, args) => {
    const email = args.email.toLowerCase();
    if (!email.endsWith(TEST_DOMAIN))
      throw new Error(`A test account is on ${TEST_DOMAIN}: ${email}`);
    const existing = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    if (existing !== null) return existing._id;
    return await ctx.db.insert("users", {
      name: args.name,
      email,
      role: args.role ?? "user",
      tier: "student",
    });
  },
});

/**
 * Opens a day of `restaurant` for a test, bookings closing at 10:00 on the day or at `closesAt`: a menu at the
 * restaurant's prices, or with `mode: "items"` the takeaway day of the demo (its items, and an order of a typed
 * name). With `soldOut`, a typed name takes every seat of the menu, or the bowls the demo order left. Only in the
 * far century that `purge` clears, so it never adds to real data; a day already open stays as it is.
 */
export const openDay = internalMutation({
  args: {
    restaurant: v.string(),
    date: v.string(),
    mode: v.optional(v.literal("items")),
    // Any instant, before now too, which no mutation allows: a day whose bookings closed.
    closesAt: v.optional(v.number()),
    soldOut: v.optional(v.literal(true)),
  },
  returns: v.id("services"),
  handler: async (ctx, args) => {
    if (!/^\d{4}-\d{2}-\d{2}$/u.test(args.date) || args.date < TEST_YEAR) {
      throw new Error(`A test day is on or after ${TEST_YEAR}-01-01: ${args.date}`);
    }
    const restaurant = await ctx.db
      .query("restaurants")
      .withIndex("by_slug", (q) => q.eq("slug", args.restaurant))
      .unique();
    if (restaurant === null) throw new Error(`No restaurant ${args.restaurant}`);
    const existing = await ctx.db
      .query("services")
      .withIndex("by_restaurant_date", (q) =>
        q.eq("restaurantId", restaurant._id).eq("date", args.date),
      )
      .unique();
    if (existing !== null) return existing._id;
    const closesAt = args.closesAt ?? parisInstant(args.date, 10);
    if (args.mode === "items") {
      const serviceId = await insertTakeawayDay(ctx, restaurant._id, args.date);
      await ctx.db.patch("services", serviceId, { closesAt });
      if (args.soldOut === true) await orderLeftBowls(ctx, serviceId);
      return serviceId;
    }
    const capacity = 20;
    const prices = restaurant.defaultPrices;
    const serviceId = await ctx.db.insert("services", {
      restaurantId: restaurant._id,
      date: args.date,
      theme: "",
      note: "",
      closesAt,
      status: "open",
      detail: {
        mode: "menu",
        menu: "Velouté de potimarron, suprême de volaille, tarte fine aux pommes",
        capacity,
        prices,
      },
    });
    if (args.soldOut === true) {
      const guests = { students: capacity, staff: 0, externals: 0 };
      await ctx.db.insert("bookings", {
        serviceId,
        name: "Groupe complet",
        observation: "",
        status: "active",
        detail: { mode: "menu", seats: capacity, guests },
        total: capacity * prices.student,
      });
    }
    return serviceId;
  },
});

/** An order of a typed name for every bowl still free on a takeaway day of the demo. */
async function orderLeftBowls(ctx: MutationCtx, serviceId: Id<"services">): Promise<void> {
  const bowl = (await itemsOf(ctx, serviceId)).find((item) => item.name === "Bowl végétarien");
  if (bowl === undefined) throw new Error("The demo takeaway day has no bowl");
  const left = bowl.stock - ((await portionsOrdered(ctx, serviceId)).get(bowl._id) ?? 0);
  await ctx.db.insert("bookings", {
    serviceId,
    name: "Commande complète",
    observation: "",
    status: "active",
    detail: {
      mode: "items",
      lines: [{ itemId: bowl._id, quantity: left, unitPrice: bowl.price, selections: [] }],
    },
    total: left * bowl.price,
  });
}
