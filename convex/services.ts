import { v, type Infer } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { publicQuery } from "./functions.ts";
import { optionGroup, prices } from "./schema.ts";

// What anyone may read of a service: no `openedBy`, no `openedByName`, nothing from `bookings`. The `returns`
// validators make Convex refuse a result that carries another field.

const publicItem = v.object({
  id: v.id("items"),
  name: v.string(),
  price: v.union(v.number(), v.null()),
  legacyVoucher: v.boolean(),
  stock: v.number(),
  booked: v.number(),
  optionGroups: v.array(optionGroup),
});

const publicService = v.object({
  id: v.id("services"),
  restaurant: v.string(),
  date: v.string(),
  theme: v.string(),
  note: v.string(),
  closesAt: v.number(),
  status: v.union(v.literal("open"), v.literal("cancelled")),
  detail: v.union(
    v.object({
      mode: v.literal("menu"),
      menu: v.string(),
      capacity: v.number(),
      seatsBooked: v.number(),
      prices: v.union(prices, v.null()),
    }),
    v.object({ mode: v.literal("items"), items: v.array(publicItem) }),
  ),
});

async function publicDetail(
  ctx: QueryCtx,
  service: Doc<"services">,
): Promise<Infer<typeof publicService>["detail"]> {
  const { detail } = service;
  if (detail.mode === "menu") {
    return {
      mode: "menu",
      menu: detail.menu,
      capacity: detail.capacity,
      seatsBooked: detail.seatsBooked,
      prices: detail.prices ?? null,
    };
  }
  const items = await ctx.db
    .query("items")
    .withIndex("by_service", (q) => q.eq("serviceId", service._id))
    .collect();
  return {
    mode: "items",
    items: items
      .toSorted((a, b) => a.position - b.position)
      .map((item) => ({
        id: item._id,
        name: item.name,
        price: item.price ?? null,
        legacyVoucher: item.legacyVoucher ?? false,
        stock: item.stock,
        booked: item.booked,
        optionGroups: item.optionGroups,
      })),
  };
}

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
    detail: await publicDetail(ctx, service),
  };
}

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
          .collect();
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
      .unique();
    return service === null ? null : await publicView(ctx, restaurant, service);
  },
});
