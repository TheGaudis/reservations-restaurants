import { v } from "convex/values";

import { publicQuery } from "./functions.ts";
import { mode, prices } from "./schema.ts";

const publicRestaurant = v.object({
  slug: v.string(),
  name: v.string(),
  description: v.string(),
  allowedModes: v.array(mode),
  defaultPrices: prices,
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
      allowedModes: restaurant.allowedModes,
      defaultPrices: restaurant.defaultPrices,
    }));
  },
});
