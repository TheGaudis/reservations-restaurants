import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Money is integer cents. Days are ISO strings `YYYY-MM-DD`, Paris time.

export const role = v.union(v.literal("user"), v.literal("staff"), v.literal("admin"));

export const prices = v.object({ student: v.number(), staff: v.number(), external: v.number() });

export const guests = v.object({ students: v.number(), staff: v.number(), externals: v.number() });

export default defineSchema({
  // Created by Convex Auth at sign-up through `users.createUser`. `email` is empty until the address is confirmed,
  // `name` until the profile is filled.
  users: defineTable({
    name: v.string(),
    email: v.string(),
    className: v.optional(v.string()),
    role,
  }).index("by_email", ["email"]),

  restaurants: defineTable({
    slug: v.string(),
    name: v.string(),
    description: v.string(),
    defaultPrices: prices,
  }).index("by_slug", ["slug"]),

  // One per restaurant and day: Convex has no unique constraint, the mutation that opens a day checks the index.
  services: defineTable({
    restaurantId: v.id("restaurants"),
    date: v.string(),
    theme: v.string(),
    note: v.string(),
    closesAt: v.number(), // instant after which a user can no longer book, edit or cancel
    status: v.union(v.literal("open"), v.literal("cancelled")),
    detail: v.object({
      mode: v.literal("menu"),
      menu: v.string(),
      capacity: v.number(),
      seatsBooked: v.number(),
      prices, // copied from the restaurant when the service opens
    }),
  }).index("by_restaurant_date", ["restaurantId", "date"]),

  bookings: defineTable({
    serviceId: v.id("services"),
    userId: v.id("users"),
    // Copied from the profile at booking time.
    name: v.string(),
    className: v.string(),
    contact: v.string(),
    observation: v.string(),
    status: v.union(v.literal("active"), v.literal("cancelled")),
    detail: v.object({ mode: v.literal("menu"), seats: v.number(), guests }),
    total: v.number(),
  })
    .index("by_service", ["serviceId"])
    .index("by_user", ["userId"]),

  // Emails kept instead of sent, on a backend without a Resend key (development).
  devOutbox: defineTable({ to: v.array(v.string()), subject: v.string(), text: v.string() }),
});
