import { v } from "convex/values";

import { publicQuery } from "./functions.ts";
import { prices } from "./schema.ts";

/**
 * The restaurants that may open a takeaway day (`items` mode); every restaurant opens in `menu` mode. A rule in
 * code rather than a field: the restaurant pédagogique serves at table only, and no screen changes it.
 */
const ITEMS_RESTAURANTS: ReadonlySet<string> = new Set(["aristide"]);

export function mayOpenItems(slug: string): boolean {
  return ITEMS_RESTAURANTS.has(slug);
}

const mode = v.union(v.literal("menu"), v.literal("items"));

export const publicRestaurant = v.object({
  slug: v.string(),
  name: v.string(),
  description: v.string(),
  defaultPrices: prices,
  /** How it may open a day. */
  modes: v.array(mode),
});

export const list = publicQuery({
  args: {},
  returns: v.array(publicRestaurant),
  handler: async (ctx) => {
    const restaurants = await ctx.db.query("restaurants").withIndex("by_slug").collect();
    return restaurants.map((restaurant) => ({
      slug: restaurant.slug,
      name: restaurant.name,
      description: restaurant.description,
      defaultPrices: restaurant.defaultPrices,
      modes: mayOpenItems(restaurant.slug)
        ? ["menu" as const, "items" as const]
        : ["menu" as const],
    }));
  },
});
