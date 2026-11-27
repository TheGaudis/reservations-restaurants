import { v } from "convex/values";

import { parisDate, parisInstant } from "../src/domain/paris.ts";
import type { Id } from "./_generated/dataModel";
import { env, internalMutation, type MutationCtx } from "./_generated/server";

// Internal: run from the CLI (`convex run seed:restaurants`), never callable by a client.

/** Address of the demo account: no domain can receive mail there, and no sign-up can take it. */
const DEMO_EMAIL = "demo@demo.invalid";

const RESTAURANTS = [
  {
    slug: "pedagogique",
    name: "Restaurant Pédagogique",
    description: "Un menu servi à table, réservé par nombre de couverts.",
    defaultPrices: { student: 495, staff: 610, external: 990 },
  },
  {
    slug: "aristide",
    name: "Aristide",
    description: "Selon les jours, un menu servi sur place ou des plats à emporter.",
    defaultPrices: { student: 495, staff: 610, external: 990 },
  },
];

async function restaurantId(ctx: MutationCtx, slug: string): Promise<Id<"restaurants"> | null> {
  const found = await ctx.db
    .query("restaurants")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
  return found === null ? null : found._id;
}

async function ensureRestaurants(ctx: MutationCtx): Promise<void> {
  for (const restaurant of RESTAURANTS) {
    if ((await restaurantId(ctx, restaurant.slug)) === null) {
      await ctx.db.insert("restaurants", restaurant);
    }
  }
}

/** The two restaurants, created once at install time. An existing restaurant keeps what an admin changed. */
export const restaurants = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await ensureRestaurants(ctx);
    return null;
  },
});

/** Paris date `days` days after the instant `now`. Noon keeps clear of the clock changes. */
function dayAfter(now: number, days: number): string {
  return parisDate(parisInstant(parisDate(now), 12) + days * 24 * 3600 * 1000);
}

/**
 * A development backend ready to use: the restaurants, and a few days of both from tomorrow on. Adds no service when
 * one already exists, so it cannot add to real data.
 */
export const demo = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await ensureRestaurants(ctx);
    if ((await ctx.db.query("services").first()) !== null) return null;
    const pedagogique = await restaurantId(ctx, "pedagogique");
    const aristide = await restaurantId(ctx, "aristide");
    if (pedagogique === null || aristide === null) {
      throw new Error("The seeded restaurants are missing");
    }
    const now = Date.now();
    const prices = { student: 495, staff: 610, external: 990 };
    const common = { theme: "", note: "", status: "open" as const };

    const menus = [
      { day: 1, theme: "Automne", menu: "Velouté de potimarron, suprême de volaille, tarte fine" },
      { day: 2, theme: "", menu: "Œuf parfait, dos de cabillaud, poire pochée" },
      { day: 8, theme: "Semaine italienne", menu: "Burrata, osso buco, tiramisu" },
    ];
    for (const { day, theme, menu } of menus) {
      const date = dayAfter(now, day);
      const serviceId = await ctx.db.insert("services", {
        ...common,
        restaurantId: pedagogique,
        date,
        theme,
        closesAt: parisInstant(date, 10),
        detail: { mode: "menu", menu, capacity: 30, prices },
      });
      // One large booking of an account nobody can sign in to: enough to show a day that is filling up.
      if (day === 1) {
        const userId = await ctx.db.insert("users", {
          name: "Groupe de démonstration",
          email: DEMO_EMAIL,
          role: "user",
        });
        await ctx.db.insert("bookings", {
          serviceId,
          userId,
          observation: "",
          status: "active",
          detail: { mode: "menu", seats: 22, guests: { students: 22, staff: 0, externals: 0 } },
          total: 22 * prices.student,
        });
      }
    }

    const menuDay = dayAfter(now, 3);
    await ctx.db.insert("services", {
      ...common,
      restaurantId: aristide,
      date: menuDay,
      closesAt: parisInstant(menuDay, 10),
      detail: {
        mode: "menu",
        menu: "Salade de chèvre chaud, blanquette de veau, crème brûlée",
        capacity: 24,
        prices,
      },
    });

    await insertTakeawayDay(ctx, aristide, dayAfter(now, 4));
    return null;
  },
});

/**
 * A takeaway day of Aristide on `date`: three items, two with options, and one order of a typed name that leaves
 * two bowls. Answers its id.
 */
export async function insertTakeawayDay(
  ctx: MutationCtx,
  aristide: Id<"restaurants">,
  date: string,
): Promise<Id<"services">> {
  const serviceId = await ctx.db.insert("services", {
    restaurantId: aristide,
    date,
    theme: "",
    note: "Retrait au comptoir à partir de 11 h 45",
    status: "open",
    closesAt: parisInstant(date, 10),
    detail: { mode: "items" },
  });
  await ctx.db.insert("items", {
    serviceId,
    name: "Lasagnes maison",
    price: 450,
    stock: 12,
    position: 0,
    optionGroups: [
      {
        id: "garniture",
        label: "Garniture",
        min: 1,
        max: 1,
        choices: [
          { id: "frites", label: "Frites" },
          { id: "salade", label: "Salade verte" },
        ],
      },
    ],
  });
  const bowl = await ctx.db.insert("items", {
    serviceId,
    name: "Bowl végétarien",
    price: 550,
    stock: 8,
    position: 1,
    optionGroups: [
      {
        id: "sans",
        label: "Sans",
        min: 0,
        max: 2,
        choices: [
          { id: "oignons", label: "Oignons" },
          { id: "coriandre", label: "Coriandre" },
        ],
      },
    ],
  });
  await ctx.db.insert("items", {
    serviceId,
    name: "Cookie aux noix",
    price: 150,
    stock: 20,
    position: 2,
    optionGroups: [],
  });
  await ctx.db.insert("bookings", {
    serviceId,
    name: "Commande de démonstration",
    observation: "",
    status: "active",
    detail: {
      mode: "items",
      lines: [{ itemId: bowl, quantity: 6, unitPrice: 550, selections: [] }],
    },
    total: 6 * 550,
  });
  return serviceId;
}

/** How far ahead `itemsDemo` looks for a free day of Aristide. */
const ITEMS_DEMO_FIRST_DAY = 4;
const ITEMS_DEMO_LAST_DAY = 60;

/**
 * A takeaway day for a development backend that `demo` seeded before `items` mode existed: the first day of
 * Aristide without a service from four days on. Nothing when Aristide already has a takeaway day from today on, so
 * running it twice adds one day. Answers the day it opened, or `null`.
 */
export const itemsDemo = internalMutation({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx) => {
    await ensureRestaurants(ctx);
    const aristide = await restaurantId(ctx, "aristide");
    if (aristide === null) throw new Error("The seeded restaurants are missing");
    const now = Date.now();
    const coming = await ctx.db
      .query("services")
      .withIndex("by_restaurant_date", (q) =>
        q.eq("restaurantId", aristide).gte("date", parisDate(now)),
      )
      .collect();
    if (coming.some((service) => service.detail.mode === "items")) return null;
    for (let days = ITEMS_DEMO_FIRST_DAY; days <= ITEMS_DEMO_LAST_DAY; days++) {
      const date = dayAfter(now, days);
      if (coming.some((service) => service.date === date)) continue;
      await insertTakeawayDay(ctx, aristide, date);
      return date;
    }
    return null;
  },
});

/** The term of `term`: a day in days after today, its restaurant, and how it stands. */
interface TermDay {
  day: number;
  restaurant: "pedagogique" | "aristide";
  kind: "menu" | "items" | "draft-empty" | "draft-ready" | "draft-no-items" | "cancelled";
  /** Seats booked out of 30 (`menu`), or orders added to the demo one (`items`). */
  fill?: number;
  theme?: string;
  /** Who created it: 0 or 1, one of the two colleagues of `term`. */
  opener: 0 | 1;
  /** Whether the account of `follower` follows it. */
  followed?: boolean;
}

// Days after today: three weeks back, six ahead, with a gap of two weeks as for the Christmas holidays.
const TERM: TermDay[] = [
  { day: -23, restaurant: "pedagogique", kind: "menu", fill: 26, opener: 0 },
  { day: -21, restaurant: "pedagogique", kind: "menu", fill: 18, opener: 0, followed: true },
  { day: -20, restaurant: "aristide", kind: "items", fill: 2, opener: 1 },
  { day: -16, restaurant: "pedagogique", kind: "menu", fill: 30, theme: "Bistrot", opener: 1 },
  { day: -13, restaurant: "aristide", kind: "items", fill: 3, opener: 1, followed: true },
  { day: -9, restaurant: "pedagogique", kind: "menu", fill: 12, opener: 0 },
  { day: -7, restaurant: "pedagogique", kind: "menu", fill: 24, opener: 0, followed: true },
  { day: -7, restaurant: "aristide", kind: "items", fill: 1, opener: 1 },
  { day: -6, restaurant: "aristide", kind: "items", fill: 0, opener: 1 },
  { day: -2, restaurant: "pedagogique", kind: "menu", fill: 30, opener: 0, followed: true },
  { day: -1, restaurant: "aristide", kind: "items", fill: 2, opener: 1, followed: true },
  { day: 5, restaurant: "pedagogique", kind: "menu", fill: 30, theme: "Menu de Noël", opener: 0 },
  { day: 6, restaurant: "aristide", kind: "items", fill: 3, opener: 1, followed: true },
  { day: 8, restaurant: "aristide", kind: "menu", fill: 9, opener: 1 },
  { day: 12, restaurant: "pedagogique", kind: "menu", fill: 0, opener: 0, followed: true },
  { day: 13, restaurant: "aristide", kind: "items", fill: 1, opener: 1 },
  {
    day: 14,
    restaurant: "pedagogique",
    kind: "menu",
    fill: 21,
    theme: "Semaine italienne",
    opener: 0,
    followed: true,
  },
  { day: 14, restaurant: "aristide", kind: "menu", fill: 6, opener: 1 },
  { day: 15, restaurant: "aristide", kind: "draft-no-items", opener: 1, followed: true },
  { day: 19, restaurant: "pedagogique", kind: "draft-empty", opener: 0 },
  { day: 20, restaurant: "aristide", kind: "items", fill: 0, opener: 1 },
  { day: 21, restaurant: "pedagogique", kind: "cancelled", fill: 14, opener: 0, followed: true },
  { day: 22, restaurant: "aristide", kind: "items", fill: 1, opener: 1 },
  { day: 40, restaurant: "pedagogique", kind: "menu", fill: 4, opener: 0 },
  { day: 42, restaurant: "pedagogique", kind: "draft-ready", theme: "Galette des rois", opener: 0 },
  { day: 43, restaurant: "aristide", kind: "items", fill: 0, opener: 1, followed: true },
];

const TERM_MENUS = [
  "Velouté de potimarron, suprême de volaille, tarte fine aux pommes",
  "Œuf parfait, dos de cabillaud, poire pochée",
  "Terrine de campagne, bœuf bourguignon, île flottante",
  "Burrata, osso buco, tiramisu",
  "Saumon gravlax, filet mignon, bûche chocolat",
];

/** Splits `seats` into tables of at most four, as named bookings. */
async function bookTables(
  ctx: MutationCtx,
  serviceId: Id<"services">,
  seats: number,
  price: number,
) {
  for (let left = seats, table = 1; left > 0; table++) {
    const size = Math.min(4, left);
    left -= size;
    await ctx.db.insert("bookings", {
      serviceId,
      name: `Table ${table}`,
      observation: "",
      status: "active",
      detail: { mode: "menu", seats: size, guests: { students: size, staff: 0, externals: 0 } },
      total: size * price,
    });
  }
}

/**
 * A term to look at in the staff area: about three past weeks and six coming ones of both restaurants, with full and
 * empty days, takeaway days, two days where both open, three drafts, a cancelled day, two openers, and about a third
 * of the days followed by the account of `follower`. Writes past days directly, which no mutation allows. Only on a
 * local backend or the development site (`SITE_URL` on localhost or `workers.dev`); a restaurant and day that already
 * has a service is left as it is.
 */
export const term = internalMutation({
  args: { follower: v.string() },
  returns: v.number(),
  handler: async (ctx, args) => {
    const site = env.SITE_URL ?? "";
    // The hosted development site too, never a production one.
    if (
      !/^http:\/\/(localhost|127\.0\.0\.1)[:/]|^https:\/\/[a-z0-9.-]+\.workers\.dev\/?$/u.test(site)
    ) {
      throw new Error(
        `seed:term runs on a local backend or the development site only (SITE_URL is « ${site} »)`,
      );
    }
    await ensureRestaurants(ctx);
    const follower = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", args.follower.toLowerCase()))
      .unique();
    if (follower === null) throw new Error(`No account ${args.follower}`);
    const openers: Id<"users">[] = [];
    for (const [email, name] of [
      ["ux-walk.florian@e2e.example", "Florian Durand"],
      ["claire.moreau@e2e.example", "Claire Moreau"],
    ] as const) {
      const existing = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", email))
        .unique();
      openers.push(
        existing?._id ??
          (await ctx.db.insert("users", { name, email, role: "staff", tier: "staff" })),
      );
    }
    const now = Date.now();
    const prices = { student: 495, staff: 610, external: 990 };
    let added = 0;
    for (const [index, entry] of TERM.entries()) {
      const restaurant = await restaurantId(ctx, entry.restaurant);
      if (restaurant === null) throw new Error("The seeded restaurants are missing");
      const date = dayAfter(now, entry.day);
      const taken = await ctx.db
        .query("services")
        .withIndex("by_restaurant_date", (q) => q.eq("restaurantId", restaurant).eq("date", date))
        .first();
      if (taken !== null) continue;
      const opener = openers[entry.opener];
      if (opener === undefined) throw new Error("No opener");
      const people = {
        openedBy: opener,
        followers: entry.followed === true ? [opener, follower._id] : [opener],
      };
      const menu = TERM_MENUS[index % TERM_MENUS.length] ?? "";
      const common = {
        restaurantId: restaurant,
        date,
        theme: entry.theme ?? "",
        note: "",
        closesAt: parisInstant(date, 10),
        ...people,
      };
      added++;
      if (entry.kind === "items") {
        const serviceId = await insertTakeawayDay(ctx, restaurant, date);
        await ctx.db.patch("services", serviceId, people);
        const cookie = (
          await ctx.db
            .query("items")
            .withIndex("by_service", (q) => q.eq("serviceId", serviceId))
            .collect()
        ).at(-1);
        if (cookie === undefined) continue;
        for (let order = 0; order < (entry.fill ?? 0); order++) {
          await ctx.db.insert("bookings", {
            serviceId,
            name: `Commande ${order + 2}`,
            observation: "",
            status: "active",
            detail: {
              mode: "items",
              lines: [{ itemId: cookie._id, quantity: 2, unitPrice: cookie.price, selections: [] }],
            },
            total: 2 * cookie.price,
          });
        }
        continue;
      }
      if (entry.kind === "draft-no-items") {
        await ctx.db.insert("services", { ...common, status: "draft", detail: { mode: "items" } });
        continue;
      }
      const empty = entry.kind === "draft-empty";
      const serviceId = await ctx.db.insert("services", {
        ...common,
        status: entry.kind === "cancelled" ? "cancelled" : entry.kind === "menu" ? "open" : "draft",
        detail: {
          mode: "menu",
          menu: empty ? "" : menu,
          capacity: empty ? 0 : entry.restaurant === "aristide" ? 24 : 30,
          prices,
        },
      });
      await bookTables(ctx, serviceId, entry.fill ?? 0, prices.student);
    }
    return added;
  },
});
