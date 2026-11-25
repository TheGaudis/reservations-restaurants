import { ConvexError, v, type Infer } from "convex/values";

import { parisDate, parisInstant } from "../src/domain/paris.ts";
import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server.js";
import { publicQuery, staffMutation } from "./functions.ts";
import { prices } from "./schema.ts";
import { seatsBooked } from "./seats.ts";

// What anyone may read of a service. Of its bookings, only the number of seats they take. The `returns` validator
// makes Convex refuse a result that carries another field.

const publicService = v.object({
  id: v.id("services"),
  restaurant: v.string(),
  date: v.string(),
  theme: v.string(),
  note: v.string(),
  closesAt: v.number(),
  status: v.union(v.literal("open"), v.literal("cancelled")),
  detail: v.object({
    mode: v.literal("menu"),
    menu: v.string(),
    capacity: v.number(),
    seatsBooked: v.number(),
    prices,
  }),
});

async function publicView(
  ctx: QueryCtx,
  restaurant: Doc<"restaurants">,
  service: Doc<"services">,
): Promise<Infer<typeof publicService>> {
  return {
    id: service._id,
    restaurant: restaurant.slug,
    date: service.date,
    theme: service.theme,
    note: service.note,
    closesAt: service.closesAt,
    status: service.status,
    detail: {
      mode: "menu",
      menu: service.detail.menu,
      capacity: service.detail.capacity,
      seatsBooked: await seatsBooked(ctx, service._id),
      prices: service.detail.prices,
    },
  };
}

/** A restaurant opens at most once a day: a year of days answers any calendar and bounds what a caller can ask. */
const LIST_MAX_PER_RESTAURANT = 366;

/**
 * Services from the day `from` on, up to the day `to` when given, of one restaurant or of both, in date order.
 * The client passes the Paris date: a query that read the clock would not be refreshed when the day changes.
 */
export const list = publicQuery({
  args: { from: v.string(), to: v.optional(v.string()), restaurant: v.optional(v.string()) },
  returns: v.array(publicService),
  handler: async (ctx, args) => {
    const restaurants = await ctx.db.query("restaurants").withIndex("by_slug").collect();
    const wanted = restaurants.filter(
      (restaurant) => args.restaurant === undefined || restaurant.slug === args.restaurant,
    );
    const perRestaurant = await Promise.all(
      wanted.map(async (restaurant) => {
        const services = await ctx.db
          .query("services")
          .withIndex("by_restaurant_date", (q) => {
            const from = q.eq("restaurantId", restaurant._id).gte("date", args.from);
            return args.to === undefined ? from : from.lte("date", args.to);
          })
          .take(LIST_MAX_PER_RESTAURANT);
        return await Promise.all(services.map((service) => publicView(ctx, restaurant, service)));
      }),
    );
    return perRestaurant
      .flat()
      .toSorted((a, b) => a.date.localeCompare(b.date) || a.restaurant.localeCompare(b.restaurant));
  },
});

/** The service of a restaurant on a day, or `null` when the restaurant does not exist or is not open that day. */
export const get = publicQuery({
  args: { restaurant: v.string(), date: v.string() },
  returns: v.union(publicService, v.null()),
  handler: async (ctx, args) => {
    const restaurant = await ctx.db
      .query("restaurants")
      .withIndex("by_slug", (q) => q.eq("slug", args.restaurant))
      .unique();
    if (restaurant === null) return null;
    const service = await ctx.db
      .query("services")
      .withIndex("by_restaurant_date", (q) =>
        q.eq("restaurantId", restaurant._id).eq("date", args.date),
      )
      .first();
    return service === null ? null : await publicView(ctx, restaurant, service);
  },
});

const MENU_MAX_LENGTH = 600;
const SHORT_TEXT_MAX_LENGTH = 200;
const CAPACITY_MAX = 500;
/** Paris hour at which a service stops taking bookings from users, unless staff chose another instant. */
const DEFAULT_CUTOFF_HOUR = 10;
const CUTOFF_MAX_ADVANCE_MS = 60 * 24 * 3600 * 1000;

/** Data of the `ConvexError` a refused opening throws; the form shows a sentence per `code`. */
export type OpenServiceError = {
  code:
    | "restaurantNotFound"
    | "invalidDate"
    | "pastDate"
    | "alreadyOpen"
    | "menuRequired"
    | "textTooLong"
    | "invalidCapacity"
    | "invalidCutoff";
};

function refuseOpening(code: OpenServiceError["code"]): never {
  throw new ConvexError<OpenServiceError>({ code });
}

/** Noon in Paris on `date`, or `null` when `date` is not a calendar day written `YYYY-MM-DD`. */
function middayOf(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(date)) return null;
  const midday = parisInstant(date, 12);
  // « 2026-02-31 » rolls over to March.
  return parisDate(midday) === date ? midday : null;
}

/**
 * Opens a day of a restaurant: one menu, a number of seats, and the restaurant's prices copied as
 * they are today. One service per restaurant and day; cancelled ones count, a cancelled day is not reopened here.
 */
export const openMenu = staffMutation({
  args: {
    restaurant: v.string(),
    date: v.string(),
    menu: v.string(),
    theme: v.string(),
    note: v.string(),
    capacity: v.number(),
    /** Instant after which users can no longer book, edit or cancel. Unset: 10:00 in Paris on the day. */
    closesAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const restaurant = await ctx.db
      .query("restaurants")
      .withIndex("by_slug", (q) => q.eq("slug", args.restaurant))
      .unique();
    if (restaurant === null) refuseOpening("restaurantNotFound");

    const midday = middayOf(args.date);
    if (midday === null) refuseOpening("invalidDate");
    if (args.date < parisDate(Date.now())) refuseOpening("pastDate");

    const menu = args.menu.trim();
    const theme = args.theme.trim();
    const note = args.note.trim();
    if (menu === "") refuseOpening("menuRequired");
    if (
      menu.length > MENU_MAX_LENGTH ||
      theme.length > SHORT_TEXT_MAX_LENGTH ||
      note.length > SHORT_TEXT_MAX_LENGTH
    ) {
      refuseOpening("textTooLong");
    }
    if (!Number.isInteger(args.capacity) || args.capacity < 1 || args.capacity > CAPACITY_MAX) {
      refuseOpening("invalidCapacity");
    }

    const closesAt = args.closesAt ?? parisInstant(args.date, DEFAULT_CUTOFF_HOUR);
    // A cutoff falls on the day of the service or before it, and not absurdly long before.
    const endOfDay = midday + 12 * 3600 * 1000;
    if (
      !Number.isInteger(closesAt) ||
      closesAt >= endOfDay ||
      closesAt < endOfDay - CUTOFF_MAX_ADVANCE_MS
    ) {
      refuseOpening("invalidCutoff");
    }

    const existing = await ctx.db
      .query("services")
      .withIndex("by_restaurant_date", (q) =>
        q.eq("restaurantId", restaurant._id).eq("date", args.date),
      )
      .first();
    if (existing !== null) refuseOpening("alreadyOpen");

    return await ctx.db.insert("services", {
      restaurantId: restaurant._id,
      date: args.date,
      theme,
      note,
      closesAt,
      status: "open",
      detail: {
        mode: "menu",
        menu,
        capacity: args.capacity,
        prices: restaurant.defaultPrices,
      },
    });
  },
});
