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
          name: "Groupe de démonstration",
          className: "",
          contact: DEMO_EMAIL,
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
    return null;
  },
});
