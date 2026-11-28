import { ConvexError, v, type Infer } from "convex/values";

import { parisDate, parisInstant } from "../src/domain/paris.ts";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server.js";
import { isStaff } from "./access.ts";
import {
  publicQuery,
  staffMutation,
  staffMutationTwins,
  staffQuery,
  staffQueryTwins,
} from "./functions.ts";
import { notifyBooking } from "./notifications.ts";
import { mayOpenItems } from "./restaurants.ts";
import { guests, optionGroup, prices, serviceStatus } from "./schema.ts";
import {
  activeBookings,
  itemsOf,
  menuBookingDetail,
  menuOf,
  orderDetail,
  orderLinesView,
  orderLineView,
  portionsOrdered,
  seatsBooked,
} from "./seats.ts";

// What anyone may read of a service. Of its bookings, only the seats or portions they take. The `returns` validator
// makes Convex refuse a result that carries another field. A draft is not part of it: to everyone but staff it does
// not exist.

/** A service that is not a draft: the only kind a public query or a booking ever sees. */
export type PublishedService = Doc<"services"> & { status: "open" | "cancelled" };

export function isPublished(service: Doc<"services">): service is PublishedService {
  return service.status !== "draft";
}

const publicItem = v.object({
  id: v.id("items"),
  name: v.string(),
  price: v.number(),
  /** Portions still on offer: the stock less the active order lines. */
  left: v.number(),
  optionGroups: v.array(optionGroup),
});

const publicMenuDetail = v.object({
  mode: v.literal("menu"),
  menu: v.string(),
  capacity: v.number(),
  seatsBooked: v.number(),
  prices,
});

const dayFields = {
  id: v.id("services"),
  restaurant: v.string(),
  date: v.string(),
  theme: v.string(),
  note: v.string(),
  closesAt: v.number(),
  detail: v.union(
    publicMenuDetail,
    v.object({ mode: v.literal("items"), items: v.array(publicItem) }),
  ),
};

export const publicService = v.object({
  ...dayFields,
  status: v.union(v.literal("open"), v.literal("cancelled")),
});

/**
 * A day of the staff list: what the public reads of it, drafts too, who opened it and whether the caller follows it;
 * a takeaway day also counts its active orders.
 */
export const staffListDay = v.object({
  ...dayFields,
  detail: v.union(
    publicMenuDetail,
    v.object({ mode: v.literal("items"), items: v.array(publicItem), orders: v.number() }),
  ),
  status: serviceStatus,
  /** The name of the account that created the day; `null` when unknown or removed since. */
  openerName: v.union(v.string(), v.null()),
  following: v.boolean(),
});

/** The items of a takeaway day with the portions each has left, in the order of its list. */
async function itemsLeft(
  ctx: QueryCtx,
  service: Doc<"services">,
): Promise<{ item: Doc<"items">; ordered: number; left: number }[]> {
  const ordered = await portionsOrdered(ctx, service._id);
  const items = await itemsOf(ctx, service._id);
  return items.map((item) => {
    const taken = ordered.get(item._id) ?? 0;
    return { item, ordered: taken, left: Math.max(0, item.stock - taken) };
  });
}

async function publicDetail(
  ctx: QueryCtx,
  service: Doc<"services">,
): Promise<Infer<typeof publicService>["detail"]> {
  const menu = menuOf(service);
  if (menu !== null) {
    return {
      mode: "menu",
      menu: menu.menu,
      capacity: menu.capacity,
      seatsBooked: await seatsBooked(ctx, service._id),
      prices: menu.prices,
    };
  }
  const items = await itemsLeft(ctx, service);
  return {
    mode: "items",
    items: items.map(({ item, left }) => ({
      id: item._id,
      name: item.name,
      price: item.price,
      left,
      optionGroups: item.optionGroups,
    })),
  };
}

/** What a list of days shows of a service, its status aside. */
async function dayView(ctx: QueryCtx, restaurant: Doc<"restaurants">, service: Doc<"services">) {
  return {
    id: service._id,
    restaurant: restaurant.slug,
    date: service.date,
    theme: service.theme,
    note: service.note,
    closesAt: service.closesAt,
    detail: await publicDetail(ctx, service),
  };
}

async function publicView(
  ctx: QueryCtx,
  restaurant: Doc<"restaurants">,
  service: PublishedService,
): Promise<Infer<typeof publicService>> {
  return { ...(await dayView(ctx, restaurant, service)), status: service.status };
}

/** A restaurant opens at most once a day: a year of days answers any calendar and bounds what a caller can ask. */
const LIST_MAX_PER_RESTAURANT = 366;

const listArgs = v.object({
  from: v.string(),
  to: v.optional(v.string()),
  restaurant: v.optional(v.string()),
});

/** The services of one restaurant or of both, from the day `from` on, up to `to`, each with its restaurant. */
async function servicesBetween(ctx: QueryCtx, args: Infer<typeof listArgs>) {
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
      return services.map((service) => ({ restaurant, service }));
    }),
  );
  return perRestaurant.flat();
}

const byDay = (a: { date: string; restaurant: string }, b: { date: string; restaurant: string }) =>
  a.date.localeCompare(b.date) || a.restaurant.localeCompare(b.restaurant);

/**
 * Services from the day `from` on, up to the day `to` when given, of one restaurant or of both, in date order;
 * drafts left out. The client passes the Paris date: a query that read the clock would not be refreshed when the
 * day changes.
 */
export const list = publicQuery({
  args: listArgs,
  returns: v.array(publicService),
  handler: async (ctx, args) => {
    const found = await servicesBetween(ctx, args);
    const views = await Promise.all(
      found.map(({ restaurant, service }) =>
        isPublished(service) ? publicView(ctx, restaurant, service) : null,
      ),
    );
    return views.filter((view) => view !== null).toSorted(byDay);
  },
});

// Who opened a day and who follows it: staff alone read them. Following gives no right; it only says which days
// are « mine ».

/** What staff read of a colleague: their name, or their address until they give one. */
function shownName(account: Doc<"users">): string {
  return account.name === "" ? account.email : account.name;
}

/** The name of the account `openedBy`; `null` when the day has no opener, or the account was removed since. */
async function nameOf(ctx: QueryCtx, openedBy: Id<"users"> | undefined): Promise<string | null> {
  if (openedBy === undefined) return null;
  const account = await ctx.db.get("users", openedBy);
  return account === null ? null : shownName(account);
}

function isFollowedBy(service: Doc<"services">, userId: Id<"users">): boolean {
  return (service.followers ?? []).includes(userId);
}

/** What the staff list shows of a day: `dayView`, and the active orders of a takeaway day. */
async function staffDayView(
  ctx: QueryCtx,
  restaurant: Doc<"restaurants">,
  service: Doc<"services">,
) {
  const view = await dayView(ctx, restaurant, service);
  if (view.detail.mode === "menu") return { ...view, detail: view.detail };
  const orders = (await activeBookings(ctx, service._id)).length;
  return { ...view, detail: { ...view.detail, orders } };
}

/** The days staff browse: `list`, drafts included, each with its opener's name and whether the caller follows it. */
export const [staffList, agentStaffList] = staffQueryTwins({
  args: listArgs.fields,
  returns: v.array(staffListDay),
  handler: async (ctx, args) => {
    const found = await servicesBetween(ctx, args);
    // A few staff accounts open every day: each is read once.
    const openers = new Map<Id<"users">, Promise<string | null>>();
    const openerName = (openedBy: Id<"users"> | undefined) => {
      if (openedBy === undefined) return null;
      const known = openers.get(openedBy) ?? nameOf(ctx, openedBy);
      openers.set(openedBy, known);
      return known;
    };
    const views = await Promise.all(
      found.map(async ({ restaurant, service }) => ({
        ...(await staffDayView(ctx, restaurant, service)),
        status: service.status,
        openerName: await openerName(service.openedBy),
        following: isFollowedBy(service, ctx.user._id),
      })),
    );
    return views.toSorted(byDay);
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

/**
 * The service of a restaurant on a day, or `null` when the restaurant does not exist or is not open that day; a
 * draft is not open.
 */
export const get = publicQuery({
  args: { restaurant: v.string(), date: v.string() },
  returns: v.union(publicService, v.null()),
  handler: async (ctx, args) => {
    const found = await serviceOn(ctx, args.restaurant, args.date);
    if (found === null || !isPublished(found.service)) return null;
    return await publicView(ctx, found.restaurant, found.service);
  },
});

// What staff read of a service: everything it was opened with, its bookings with the name and class of each
// person (read from the account, never copied, or as staff typed them), and the totals of the active ones.

const person = {
  id: v.id("bookings"),
  status: v.union(v.literal("active"), v.literal("cancelled")),
  /** The account the booking is for; `null` for a name typed by staff. */
  accountId: v.union(v.id("users"), v.null()),
  /** `null` when the account was removed since. */
  name: v.union(v.string(), v.null()),
  className: v.union(v.string(), v.null()),
  observation: v.string(),
  total: v.number(),
};

const staffBooking = v.object({ ...person, seats: v.number(), guests });

const staffOrder = v.object({ ...person, lines: v.array(orderLineView) });

const missingPart = v.union(v.literal("menu"), v.literal("capacity"), v.literal("items"));

const serviceFields = {
  id: v.id("services"),
  restaurant: v.string(),
  date: v.string(),
  theme: v.string(),
  note: v.string(),
  closesAt: v.number(),
  status: serviceStatus,
  /** What a draft still lacks to be published; empty once it has all it needs, and on a published day. */
  missing: v.array(missingPart),
  /** The name of the account that created the day; `null` when unknown or removed since. */
  openerName: v.union(v.string(), v.null()),
  /** Staff accounts following the day, by name. */
  followers: v.array(v.object({ id: v.id("users"), name: v.string() })),
  /** Whether the caller follows the day. */
  following: v.boolean(),
};

export const staffService = v.union(
  v.object({
    ...serviceFields,
    detail: v.object({
      mode: v.literal("menu"),
      menu: v.string(),
      capacity: v.number(),
      prices,
    }),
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
  }),
  v.object({
    ...serviceFields,
    detail: v.object({
      mode: v.literal("items"),
      /** In the order of the list, with the portions their active order lines take. */
      items: v.array(
        v.object({
          id: v.id("items"),
          name: v.string(),
          price: v.number(),
          stock: v.number(),
          ordered: v.number(),
          optionGroups: v.array(optionGroup),
        }),
      ),
    }),
    totals: v.object({ bookings: v.number(), observations: v.number() }),
    /** Active and cancelled orders, by name. */
    bookings: v.array(staffOrder),
  }),
);

/** What a draft lacks to be published: a menu and seats (`menu` mode), an item (`items` mode). */
async function missingParts(
  ctx: QueryCtx,
  service: Doc<"services">,
): Promise<Infer<typeof missingPart>[]> {
  const menu = menuOf(service);
  if (menu === null) return (await itemsOf(ctx, service._id)).length === 0 ? ["items"] : [];
  const missing: Infer<typeof missingPart>[] = [];
  if (menu.menu === "") missing.push("menu");
  if (menu.capacity < 1) missing.push("capacity");
  return missing;
}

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

const byName = (a: { name: string | null }, b: { name: string | null }) =>
  (a.name ?? "").localeCompare(b.name ?? "", "fr");

/**
 * The accounts following a day, by name; an account without a name yet by its address. One removed, or no longer
 * staff, is left out.
 */
async function followersOf(
  ctx: QueryCtx,
  service: Doc<"services">,
): Promise<{ id: Id<"users">; name: string }[]> {
  const accounts = await Promise.all(
    (service.followers ?? []).map((userId) => ctx.db.get("users", userId)),
  );
  return accounts
    .flatMap((account) =>
      account !== null && isStaff(account) ? [{ id: account._id, name: shownName(account) }] : [],
    )
    .toSorted(byName);
}

/**
 * The service of a restaurant on a day as staff see it, or `null` when the restaurant does not exist or is not
 * open that day.
 */
export const [forStaff, agentForStaff] = staffQueryTwins({
  args: { restaurant: v.string(), date: v.string() },
  returns: v.union(staffService, v.null()),
  handler: async (ctx, args): Promise<Infer<typeof staffService> | null> => {
    const found = await serviceOn(ctx, args.restaurant, args.date);
    if (found === null) return null;
    const { restaurant, service } = found;
    const all = await ctx.db
      .query("bookings")
      .withIndex("by_service", (q) => q.eq("serviceId", service._id))
      .collect();
    const active = await activeBookings(ctx, service._id);
    const common = {
      id: service._id,
      restaurant: restaurant.slug,
      date: service.date,
      theme: service.theme,
      note: service.note,
      closesAt: service.closesAt,
      status: service.status,
      missing: service.status === "draft" ? await missingParts(ctx, service) : [],
      openerName: await nameOf(ctx, service.openedBy),
      followers: await followersOf(ctx, service),
      following: isFollowedBy(service, ctx.user._id),
    };
    const observations = active.filter((booking) => booking.observation !== "").length;
    const personFields = async (booking: Doc<"bookings">) => ({
      id: booking._id,
      status: booking.status,
      accountId: booking.userId ?? null,
      ...(await personOf(ctx, booking)),
      observation: booking.observation,
      total: booking.total,
    });

    const menu = menuOf(service);
    if (menu === null) {
      const items = await itemsLeft(ctx, service);
      const orders = await Promise.all(
        all.map(async (booking) => ({
          ...(await personFields(booking)),
          lines: await orderLinesView(ctx, orderDetail(booking).lines),
        })),
      );
      return {
        ...common,
        detail: {
          mode: "items",
          items: items.map(({ item, ordered }) => ({
            id: item._id,
            name: item.name,
            price: item.price,
            stock: item.stock,
            ordered,
            optionGroups: item.optionGroups,
          })),
        },
        totals: { bookings: active.length, observations },
        bookings: orders.toSorted(byName),
      };
    }

    const bookings = await Promise.all(
      all.map(async (booking) => {
        const detail = menuBookingDetail(booking);
        return { ...(await personFields(booking)), seats: detail.seats, guests: detail.guests };
      }),
    );
    const sum = (count: (people: Infer<typeof guests>) => number) =>
      active.reduce((total, booking) => total + count(menuBookingDetail(booking).guests), 0);
    return {
      ...common,
      detail: { mode: "menu", menu: menu.menu, capacity: menu.capacity, prices: menu.prices },
      totals: {
        bookings: active.length,
        seats: await seatsBooked(ctx, service._id),
        guests: {
          students: sum((people) => people.students),
          staff: sum((people) => people.staff),
          externals: sum((people) => people.externals),
        },
        observations,
      },
      bookings: bookings.toSorted(byName),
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

/** What a draft still lacks to be published. */
export type MissingPart = Infer<typeof missingPart>;

/** Data of the `ConvexError` a refused creation or change of a service throws; the form shows a sentence per `code`. */
export type OpenServiceError =
  | {
      code:
        | "restaurantNotFound"
        | "serviceNotFound"
        | "serviceCancelled"
        | "wrongMode"
        | "modeNotAllowed"
        | "invalidDate"
        | "pastDate"
        /** Creating days without a date. */
        | "noDate"
        /** Creating more days at once than `DRAFTS_MAX`. */
        | "tooManyDates"
        | "menuRequired"
        | "textTooLong"
        | "invalidCapacity"
        | "capacityBelowBooked"
        | "invalidPrices"
        | "pricesLocked"
        | "invalidCutoff"
        /** Publishing or discarding a service that is not a draft. */
        | "notDraft"
        /** Unpublishing or cancelling a draft. */
        | "notPublished"
        /** Unpublishing or discarding a day that a booking, active or cancelled, points at. */
        | "hasBookings";
    }
  /** Publishing a draft that lacks `missing`. */
  | { code: "incomplete"; missing: MissingPart[] }
  /** Creating days on dates that cannot take one: each with why. Nothing was created. */
  | { code: "datesRefused"; dates: DateFault[] };

/** Why a date of `createDrafts` cannot take a new day. */
export type DateFault = {
  date: string;
  reason: "invalidDate" | "pastDate" | "duplicate" | "alreadyOpen";
};

function refuseOpening(
  code: Exclude<OpenServiceError["code"], "incomplete" | "datesRefused">,
): never {
  throw new ConvexError<OpenServiceError>({ code });
}

/** Noon in Paris on `date`, or `null` when `date` is not a calendar day written `YYYY-MM-DD`. */
function middayOf(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(date)) return null;
  const midday = parisInstant(date, 12);
  // « 2026-02-31 » rolls over to March.
  return parisDate(midday) === date ? midday : null;
}

/** The trimmed theme and note of a day, refused when one of them is too long. */
function dayTexts(args: { theme: string; note: string }) {
  const theme = args.theme.trim();
  const note = args.note.trim();
  if (theme.length > SHORT_TEXT_MAX_LENGTH || note.length > SHORT_TEXT_MAX_LENGTH) {
    refuseOpening("textTooLong");
  }
  return { theme, note };
}

/**
 * The trimmed texts of a menu service, refused when one of them is too long, or when the menu is missing on a
 * published day.
 */
function menuTexts(args: { menu: string; theme: string; note: string }, draft: boolean) {
  const menu = args.menu.trim();
  if (menu === "" && !draft) refuseOpening("menuRequired");
  if (menu.length > MENU_MAX_LENGTH) refuseOpening("textTooLong");
  return { menu, ...dayTexts(args) };
}

/** Seats of a service: a whole number up to the maximum, at least one once published. */
function checkCapacity(capacity: number, draft: boolean): void {
  const least = draft ? 0 : 1;
  if (!Number.isInteger(capacity) || capacity < least || capacity > CAPACITY_MAX) {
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

/** Days created at once, at most: a term of school days, with room to spare. */
export const DRAFTS_MAX = 60;

/**
 * Why each date of `dates` cannot take a new day of `restaurantId`: not a calendar day, before today, given twice,
 * or a day the restaurant already has, drafts and cancelled ones included. Empty when all can.
 */
async function dateFaults(
  ctx: QueryCtx,
  restaurantId: Id<"restaurants">,
  dates: readonly string[],
): Promise<DateFault[]> {
  const today = parisDate(Date.now());
  const seen = new Set<string>();
  const faults: DateFault[] = [];
  for (const date of dates) {
    const fault = async (): Promise<DateFault["reason"] | null> => {
      if (middayOf(date) === null) return "invalidDate";
      if (date < today) return "pastDate";
      if (seen.has(date)) return "duplicate";
      const existing = await ctx.db
        .query("services")
        .withIndex("by_restaurant_date", (q) => q.eq("restaurantId", restaurantId).eq("date", date))
        .first();
      return existing === null ? null : "alreadyOpen";
    };
    const reason = await fault();
    seen.add(date);
    if (reason !== null) faults.push({ date, reason });
  }
  return faults;
}

/** The seats of a restaurant's latest menu day that had some, by date; 0 when it never had one. */
async function usualCapacity(ctx: QueryCtx, restaurantId: Id<"restaurants">): Promise<number> {
  const services = ctx.db
    .query("services")
    .withIndex("by_restaurant_date", (q) => q.eq("restaurantId", restaurantId))
    .order("desc");
  for await (const service of services) {
    const menu = menuOf(service);
    if (menu !== null && menu.capacity > 0) return menu.capacity;
  }
  return 0;
}

/**
 * Creates days of a restaurant as drafts, one per date, which staff fill in and publish from their pages: in `menu`
 * mode an empty menu, the seats of the restaurant's latest menu day and its default prices; in `items` mode no
 * item. Bookings close at 10:00 in Paris on each day. One service per restaurant and day; drafts and cancelled ones
 * count. All or nothing: when one date cannot take a day, none is created and the refusal lists each date at fault.
 * The caller opens and follows each day. Returns the new days in the order of `dates`.
 */
export const [createDrafts, agentCreateDrafts] = staffMutationTwins({
  args: {
    restaurant: v.string(),
    dates: v.array(v.string()),
    mode: v.union(v.literal("menu"), v.literal("items")),
  },
  returns: v.array(v.id("services")),
  handler: async (ctx, args) => {
    const restaurant = await ctx.db
      .query("restaurants")
      .withIndex("by_slug", (q) => q.eq("slug", args.restaurant))
      .unique();
    if (restaurant === null) refuseOpening("restaurantNotFound");
    if (args.mode === "items" && !mayOpenItems(restaurant.slug)) refuseOpening("modeNotAllowed");
    if (args.dates.length === 0) refuseOpening("noDate");
    if (args.dates.length > DRAFTS_MAX) refuseOpening("tooManyDates");
    const faults = await dateFaults(ctx, restaurant._id, args.dates);
    if (faults.length > 0) {
      throw new ConvexError<OpenServiceError>({ code: "datesRefused", dates: faults });
    }
    const detail: Doc<"services">["detail"] =
      args.mode === "items"
        ? { mode: "items" }
        : {
            mode: "menu",
            menu: "",
            capacity: await usualCapacity(ctx, restaurant._id),
            prices: restaurant.defaultPrices,
          };
    const created: Id<"services">[] = [];
    for (const date of args.dates) {
      created.push(
        await ctx.db.insert("services", {
          restaurantId: restaurant._id,
          date,
          theme: "",
          note: "",
          closesAt: parisInstant(date, DEFAULT_CUTOFF_HOUR),
          status: "draft",
          detail,
          openedBy: ctx.user._id,
          followers: [ctx.user._id],
        }),
      );
    }
    return created;
  },
});

/** A service staff may change: it exists and is not cancelled. */
async function changeableService(ctx: QueryCtx, serviceId: Id<"services">) {
  const service = await ctx.db.get("services", serviceId);
  if (service === null) refuseOpening("serviceNotFound");
  if (service.status === "cancelled") refuseOpening("serviceCancelled");
  const midday = middayOf(service.date);
  if (midday === null) refuseOpening("invalidDate");
  return { service, midday };
}

/** Changes the texts and the cutoff of a takeaway day; its items change through `items.ts`. */
export const [updateItemsDay, agentUpdateItemsDay] = staffMutationTwins({
  args: { serviceId: v.id("services"), theme: v.string(), note: v.string(), closesAt: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { service, midday } = await changeableService(ctx, args.serviceId);
    if (service.detail.mode !== "items") refuseOpening("wrongMode");
    const { theme, note } = dayTexts(args);
    const closesAt = cutoffOf(service.date, midday, args.closesAt);
    await ctx.db.patch("services", service._id, { theme, note, closesAt });
    return null;
  },
});

const samePrices = (a: Infer<typeof prices>, b: Infer<typeof prices>) =>
  a.student === b.student && a.staff === b.staff && a.external === b.external;

/**
 * Changes what a service offers: its texts, its seats, its prices and its cutoff; not its day. A draft may keep an
 * empty menu and no seat; a published day may not. The seats cannot go below those already booked, read in the
 * same transaction as the change. The prices cannot change once a booking holds seats: its amount was computed
 * with them.
 */
export const [updateMenu, agentUpdateMenu] = staffMutationTwins({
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
    const { service, midday } = await changeableService(ctx, args.serviceId);
    const current = menuOf(service);
    if (current === null) refuseOpening("wrongMode");
    const draft = service.status === "draft";

    const { menu, theme, note } = menuTexts(args, draft);
    checkCapacity(args.capacity, draft);
    checkPrices(args.prices);
    const closesAt = cutoffOf(service.date, midday, args.closesAt);

    const active = await activeBookings(ctx, service._id);
    if (args.capacity < (await seatsBooked(ctx, service._id))) {
      refuseOpening("capacityBelowBooked");
    }
    if (active.length > 0 && !samePrices(args.prices, current.prices)) {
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

/** Whether any booking, active or cancelled, points at a service. */
async function everBooked(ctx: QueryCtx, serviceId: Id<"services">): Promise<boolean> {
  const booking = await ctx.db
    .query("bookings")
    .withIndex("by_service", (q) => q.eq("serviceId", serviceId))
    .first();
  return booking !== null;
}

/** The draft `serviceId`, refused when it is anything else. */
async function draftOf(ctx: QueryCtx, serviceId: Id<"services">): Promise<Doc<"services">> {
  const service = await ctx.db.get("services", serviceId);
  if (service === null) refuseOpening("serviceNotFound");
  if (service.status === "cancelled") refuseOpening("serviceCancelled");
  if (service.status !== "draft") refuseOpening("notDraft");
  return service;
}

/**
 * Publishes a draft: from now on everyone sees the day and can book on it. Refused on a past day, and while the
 * draft lacks something (`missingParts`), which the refusal lists.
 */
export const [publish, agentPublish] = staffMutationTwins({
  args: { serviceId: v.id("services") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const service = await draftOf(ctx, args.serviceId);
    if (service.date < parisDate(Date.now())) refuseOpening("pastDate");
    const missing = await missingParts(ctx, service);
    if (missing.length > 0)
      throw new ConvexError<OpenServiceError>({ code: "incomplete", missing });
    await ctx.db.patch("services", service._id, { status: "open" });
    return null;
  },
});

/**
 * Turns a published day back into a draft, hidden from everyone but staff. Only while no booking, active or
 * cancelled, points at it: a draft can be deleted, and a day somebody booked on never is. Not on a past day.
 */
export const [unpublish, agentUnpublish] = staffMutationTwins({
  args: { serviceId: v.id("services") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const service = await ctx.db.get("services", args.serviceId);
    if (service === null) refuseOpening("serviceNotFound");
    if (service.status === "cancelled") refuseOpening("serviceCancelled");
    if (service.status === "draft") refuseOpening("notPublished");
    if (service.date < parisDate(Date.now())) refuseOpening("pastDate");
    if (await everBooked(ctx, service._id)) refuseOpening("hasBookings");
    await ctx.db.patch("services", service._id, { status: "draft" });
    return null;
  },
});

/**
 * Deletes a draft and its items: its day is free again. The one deletion of the app, so it checks again that no
 * booking points at the service, whatever its status says.
 */
export const discardDraft = staffMutation({
  args: { serviceId: v.id("services") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const service = await draftOf(ctx, args.serviceId);
    if (await everBooked(ctx, service._id)) refuseOpening("hasBookings");
    for (const item of await itemsOf(ctx, service._id)) await ctx.db.delete("items", item._id);
    await ctx.db.delete("services", service._id);
    return null;
  },
});

/**
 * Cancels a service and, in the same transaction, each of its active bookings: nothing is deleted, the seats are
 * freed and the day cannot be opened again. A past day stays as it was served; a draft is discarded instead.
 * Returns how many bookings it cancelled.
 */
export const [cancel, agentCancel] = staffMutationTwins({
  args: { serviceId: v.id("services") },
  returns: v.number(),
  handler: async (ctx, args) => {
    const service = await ctx.db.get("services", args.serviceId);
    if (service === null) refuseOpening("serviceNotFound");
    if (service.status === "cancelled") refuseOpening("serviceCancelled");
    if (service.status === "draft") refuseOpening("notPublished");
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

/** Data of the `ConvexError` a refused follow or unfollow throws. */
export type FollowError = {
  code:
    | "serviceNotFound"
    /** No confirmed account of that id. */
    | "accountNotFound"
    /** The account is neither staff nor admin. */
    | "notStaff";
};

function refuseFollow(code: FollowError["code"]): never {
  throw new ConvexError<FollowError>({ code });
}

const followArgs = { serviceId: v.id("services"), accountId: v.id("users") };

/**
 * Adds a staff account, the caller's or a colleague's, to the followers of a day of any status, past ones included.
 * Adding an account that already follows changes nothing.
 */
export const follow = staffMutation({
  args: followArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const service = await ctx.db.get("services", args.serviceId);
    if (service === null) refuseFollow("serviceNotFound");
    const account = await ctx.db.get("users", args.accountId);
    if (account === null || account.email === "") refuseFollow("accountNotFound");
    if (!isStaff(account)) refuseFollow("notStaff");
    const followers = service.followers ?? [];
    if (followers.includes(account._id)) return null;
    await ctx.db.patch("services", service._id, { followers: [...followers, account._id] });
    return null;
  },
});

/**
 * Removes an account from the followers of a day, whoever it is: one no longer staff can be taken off too. Removing
 * one that does not follow changes nothing.
 */
export const unfollow = staffMutation({
  args: followArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const service = await ctx.db.get("services", args.serviceId);
    if (service === null) refuseFollow("serviceNotFound");
    const followers = service.followers ?? [];
    if (!followers.includes(args.accountId)) return null;
    await ctx.db.patch("services", service._id, {
      followers: followers.filter((userId) => userId !== args.accountId),
    });
    return null;
  },
});

/**
 * The confirmed staff and admin accounts, by name, for the picker that adds a follower to a day. The address tells
 * namesakes apart; an account that has not given its name yet is left out, as in the booking picker.
 */
export const staffAccounts = staffQuery({
  args: {},
  returns: v.array(v.object({ id: v.id("users"), name: v.string(), email: v.string() })),
  handler: async (ctx) => {
    // A school's worth of accounts, and no index on the role: a scan.
    const users = await ctx.db.query("users").collect();
    return users
      .filter((user) => user.email !== "" && user.name !== "" && isStaff(user))
      .toSorted((a, b) => a.name.localeCompare(b.name, "fr") || a.email.localeCompare(b.email))
      .map((user) => ({ id: user._id, name: user.name, email: user.email }));
  },
});
