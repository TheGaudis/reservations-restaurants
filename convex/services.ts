import { ConvexError, v, type Infer } from "convex/values";

import { parisDate, parisInstant } from "../src/domain/paris.ts";
import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server.js";
import { publicQuery, staffMutation, staffQuery } from "./functions.ts";
import { notifyBooking } from "./notifications.ts";
import { guests, prices } from "./schema.ts";
import { activeBookings, seatsBooked } from "./seats.ts";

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

/** The restaurant of `slug` and its service on `date`, or `null` when either does not exist. */
async function serviceOn(
  ctx: QueryCtx,
  slug: string,
  date: string,
): Promise<{ restaurant: Doc<"restaurants">; service: Doc<"services"> } | null> {
  const restaurant = await ctx.db
    .query("restaurants")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
  if (restaurant === null) return null;
  const service = await ctx.db
    .query("services")
    .withIndex("by_restaurant_date", (q) => q.eq("restaurantId", restaurant._id).eq("date", date))
    .first();
  return service === null ? null : { restaurant, service };
}

/** The service of a restaurant on a day, or `null` when the restaurant does not exist or is not open that day. */
export const get = publicQuery({
  args: { restaurant: v.string(), date: v.string() },
  returns: v.union(publicService, v.null()),
  handler: async (ctx, args) => {
    const found = await serviceOn(ctx, args.restaurant, args.date);
    return found === null ? null : await publicView(ctx, found.restaurant, found.service);
  },
});

// What staff read of a service: everything it was opened with, its bookings with the name and class of each
// person (read from the account, never copied, or as staff typed them), and the totals of the active ones.

const staffBooking = v.object({
  id: v.id("bookings"),
  status: v.union(v.literal("active"), v.literal("cancelled")),
  /** The account the booking is for; `null` for a name typed by staff. */
  accountId: v.union(v.id("users"), v.null()),
  /** `null` when the account was removed since. */
  name: v.union(v.string(), v.null()),
  className: v.union(v.string(), v.null()),
  observation: v.string(),
  seats: v.number(),
  guests,
  total: v.number(),
});

const staffService = v.object({
  id: v.id("services"),
  restaurant: v.string(),
  date: v.string(),
  theme: v.string(),
  note: v.string(),
  closesAt: v.number(),
  status: v.union(v.literal("open"), v.literal("cancelled")),
  detail: v.object({ mode: v.literal("menu"), menu: v.string(), capacity: v.number(), prices }),
  /** Sums over the active bookings. */
  totals: v.object({
    bookings: v.number(),
    seats: v.number(),
    guests,
    /** Active bookings that carry an observation. */
    observations: v.number(),
  }),
  /** Active and cancelled ones, by name. */
  bookings: v.array(staffBooking),
});

/** The name and class of a booking's person: from its account, or as staff typed them; `null` for a removed account. */
async function personOf(
  ctx: QueryCtx,
  booking: Doc<"bookings">,
): Promise<{ name: string | null; className: string | null }> {
  if (booking.userId === undefined) {
    return { name: booking.name ?? null, className: booking.className ?? null };
  }
  const user = await ctx.db.get("users", booking.userId);
  return user === null
    ? { name: null, className: null }
    : { name: user.name, className: user.className ?? null };
}

/**
 * The service of a restaurant on a day as staff see it, or `null` when the restaurant does not exist or is not
 * open that day.
 */
export const forStaff = staffQuery({
  args: { restaurant: v.string(), date: v.string() },
  returns: v.union(staffService, v.null()),
  handler: async (ctx, args) => {
    const found = await serviceOn(ctx, args.restaurant, args.date);
    if (found === null) return null;
    const { restaurant, service } = found;
    const all = await ctx.db
      .query("bookings")
      .withIndex("by_service", (q) => q.eq("serviceId", service._id))
      .collect();
    const bookings = await Promise.all(
      all.map(async (booking): Promise<Infer<typeof staffBooking>> => {
        const person = await personOf(ctx, booking);
        return {
          id: booking._id,
          status: booking.status,
          accountId: booking.userId ?? null,
          ...person,
          observation: booking.observation,
          seats: booking.detail.seats,
          guests: booking.detail.guests,
          total: booking.total,
        };
      }),
    );
    const active = await activeBookings(ctx, service._id);
    const sum = (count: (booking: Doc<"bookings">) => number) =>
      active.reduce((total, booking) => total + count(booking), 0);
    return {
      id: service._id,
      restaurant: restaurant.slug,
      date: service.date,
      theme: service.theme,
      note: service.note,
      closesAt: service.closesAt,
      status: service.status,
      detail: {
        mode: "menu" as const,
        menu: service.detail.menu,
        capacity: service.detail.capacity,
        prices: service.detail.prices,
      },
      totals: {
        bookings: active.length,
        seats: await seatsBooked(ctx, service._id),
        guests: {
          students: sum((booking) => booking.detail.guests.students),
          staff: sum((booking) => booking.detail.guests.staff),
          externals: sum((booking) => booking.detail.guests.externals),
        },
        observations: active.filter((booking) => booking.observation !== "").length,
      },
      bookings: bookings.toSorted((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "fr")),
    };
  },
});

const MENU_MAX_LENGTH = 600;
const SHORT_TEXT_MAX_LENGTH = 200;
const CAPACITY_MAX = 500;
/** Highest price of a seat, in cents: a typo of a few zeros is refused. */
export const PRICE_MAX = 100_000;
/** Paris hour at which a service stops taking bookings from users, unless staff chose another instant. */
const DEFAULT_CUTOFF_HOUR = 10;
const CUTOFF_MAX_ADVANCE_MS = 60 * 24 * 3600 * 1000;

/** Data of the `ConvexError` a refused opening or change of a service throws; the form shows a sentence per `code`. */
export type OpenServiceError = {
  code:
    | "restaurantNotFound"
    | "serviceNotFound"
    | "serviceCancelled"
    | "invalidDate"
    | "pastDate"
    | "alreadyOpen"
    | "menuRequired"
    | "textTooLong"
    | "invalidCapacity"
    | "capacityBelowBooked"
    | "invalidPrices"
    | "pricesLocked"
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

/** The trimmed texts of a menu service, refused when the menu is missing or one of them is too long. */
function menuTexts(args: { menu: string; theme: string; note: string }) {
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
  return { menu, theme, note };
}

function checkCapacity(capacity: number): void {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > CAPACITY_MAX) {
    refuseOpening("invalidCapacity");
  }
}

function checkPrices(given: Infer<typeof prices>): void {
  for (const price of [given.student, given.staff, given.external]) {
    if (!Number.isInteger(price) || price < 0 || price > PRICE_MAX) refuseOpening("invalidPrices");
  }
}

/**
 * The cutoff of a service on `date`: the one given, or 10:00 in Paris on the day. It falls on the day of the
 * service or before it, and not absurdly long before. It may be past: a day opened late is booked by staff only.
 */
function cutoffOf(date: string, midday: number, given: number | undefined): number {
  const closesAt = given ?? parisInstant(date, DEFAULT_CUTOFF_HOUR);
  const endOfDay = midday + 12 * 3600 * 1000;
  if (
    !Number.isInteger(closesAt) ||
    closesAt >= endOfDay ||
    closesAt < endOfDay - CUTOFF_MAX_ADVANCE_MS
  ) {
    refuseOpening("invalidCutoff");
  }
  return closesAt;
}

/**
 * Opens a day of a restaurant: one menu, a number of seats, and the prices it is sold at, copied from the
 * restaurant when not given. One service per restaurant and day; cancelled ones count, a cancelled day is not
 * reopened here.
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
    /** Unset: the restaurant's default prices. */
    prices: v.optional(prices),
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

    const { menu, theme, note } = menuTexts(args);
    checkCapacity(args.capacity);
    const servicePrices = args.prices ?? restaurant.defaultPrices;
    checkPrices(servicePrices);
    const closesAt = cutoffOf(args.date, midday, args.closesAt);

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
      detail: { mode: "menu", menu, capacity: args.capacity, prices: servicePrices },
    });
  },
});

const samePrices = (a: Infer<typeof prices>, b: Infer<typeof prices>) =>
  a.student === b.student && a.staff === b.staff && a.external === b.external;

/**
 * Changes what a service offers: its texts, its seats, its prices and its cutoff; not its day. The seats cannot
 * go below those already booked, read in the same transaction as the change. The prices cannot change once a
 * booking holds seats: its amount was computed with them.
 */
export const updateMenu = staffMutation({
  args: {
    serviceId: v.id("services"),
    menu: v.string(),
    theme: v.string(),
    note: v.string(),
    capacity: v.number(),
    closesAt: v.number(),
    prices,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const service = await ctx.db.get("services", args.serviceId);
    if (service === null) refuseOpening("serviceNotFound");
    if (service.status === "cancelled") refuseOpening("serviceCancelled");
    const midday = middayOf(service.date);
    if (midday === null) refuseOpening("invalidDate");

    const { menu, theme, note } = menuTexts(args);
    checkCapacity(args.capacity);
    checkPrices(args.prices);
    const closesAt = cutoffOf(service.date, midday, args.closesAt);

    const active = await activeBookings(ctx, service._id);
    if (args.capacity < (await seatsBooked(ctx, service._id))) {
      refuseOpening("capacityBelowBooked");
    }
    if (active.length > 0 && !samePrices(args.prices, service.detail.prices)) {
      refuseOpening("pricesLocked");
    }

    await ctx.db.patch("services", service._id, {
      theme,
      note,
      closesAt,
      detail: { mode: "menu", menu, capacity: args.capacity, prices: args.prices },
    });
    return null;
  },
});

/**
 * Cancels a service and, in the same transaction, each of its active bookings: nothing is deleted, the seats are
 * freed and the day cannot be opened again. A past day stays as it was served. Returns how many bookings it
 * cancelled.
 */
export const cancel = staffMutation({
  args: { serviceId: v.id("services") },
  returns: v.number(),
  handler: async (ctx, args) => {
    const service = await ctx.db.get("services", args.serviceId);
    if (service === null) refuseOpening("serviceNotFound");
    if (service.status === "cancelled") refuseOpening("serviceCancelled");
    if (service.date < parisDate(Date.now())) refuseOpening("pastDate");
    const active = await activeBookings(ctx, service._id);
    for (const booking of active) {
      await ctx.db.patch("bookings", booking._id, { status: "cancelled" });
    }
    await ctx.db.patch("services", service._id, { status: "cancelled" });
    // Every account with a booking hears of it, the caller's own included.
    for (const booking of active) await notifyBooking(ctx, booking, service, "serviceCancelled");
    return active.length;
  },
});
