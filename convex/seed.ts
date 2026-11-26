import { v } from "convex/values";

import { parisDate, parisInstant } from "../src/domain/paris.ts";
import type { Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";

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
