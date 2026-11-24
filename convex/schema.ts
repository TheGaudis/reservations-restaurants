import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Money is integer cents. Days are ISO strings `YYYY-MM-DD`, Paris time. A field marked « import » is optional so
// that rows of the old Sheets data fit.

export const role = v.union(v.literal("user"), v.literal("staff"), v.literal("admin"));

export const mode = v.union(v.literal("menu"), v.literal("items"));

export const prices = v.object({ student: v.number(), staff: v.number(), external: v.number() });

export const optionGroup = v.object({
  id: v.string(),
  label: v.string(),
  // 1 and 1: one required choice; 0 and n: optional extras.
  min: v.number(),
  max: v.number(),
  choices: v.array(v.object({ id: v.string(), label: v.string() })),
});

export default defineSchema({
  // Created by Convex Auth at sign-up through `users.createUser`. `email` is empty until the address is confirmed,
  // `name` until the profile is filled.
  users: defineTable({
    name: v.string(),
    email: v.string(),
    className: v.optional(v.string()),
    role,
    notifyNewDays: v.boolean(),
  }).index("by_email", ["email"]),

  restaurants: defineTable({
    slug: v.string(),
    name: v.string(),
    description: v.string(),
    allowedModes: v.array(mode),
    defaultPrices: prices,
  }).index("by_slug", ["slug"]),

  // One per restaurant and day: Convex has no unique constraint, the mutation that opens a day checks the index.
  services: defineTable({
    restaurantId: v.id("restaurants"),
    date: v.string(),
    theme: v.string(),
    note: v.string(),
    openedBy: v.optional(v.id("users")), // import: absent
    openedByName: v.optional(v.string()), // import: name typed in the old site
    closesAt: v.number(), // instant after which a user can no longer book, edit or cancel
    status: v.union(v.literal("open"), v.literal("cancelled")),
    detail: v.union(
      v.object({
        mode: v.literal("menu"),
        menu: v.string(),
        capacity: v.number(),
        seatsBooked: v.number(),
        prices: v.optional(prices), // copied from the restaurant when the service opens; import: absent
      }),
      v.object({ mode: v.literal("items") }),
    ),
  }).index("by_restaurant_date", ["restaurantId", "date"]),

  // `items` mode only.
  items: defineTable({
    serviceId: v.id("services"),
    name: v.string(),
    price: v.optional(v.number()), // import: absent for a voucher dish
    legacyVoucher: v.optional(v.boolean()), // import: « ticket restaurant » dish
    stock: v.number(),
    booked: v.number(),
    position: v.number(),
    optionGroups: v.array(optionGroup),
  }).index("by_service", ["serviceId"]),

  bookings: defineTable({
    serviceId: v.id("services"),
    userId: v.optional(v.id("users")), // absent: free-text entry by staff, or import
    createdBy: v.optional(v.id("users")), // import: absent
    // Copied from the profile at booking time.
    name: v.string(),
    className: v.string(),
    contact: v.string(),
    observation: v.string(),
    status: v.union(v.literal("active"), v.literal("cancelled")),
    detail: v.union(
      v.object({
        mode: v.literal("menu"),
        seats: v.number(),
        // import: absent on bookings older than the prices
        guests: v.optional(
          v.object({ students: v.number(), staff: v.number(), externals: v.number() }),
        ),
      }),
      v.object({
        mode: v.literal("items"),
        legacyServiceMode: v.optional(v.union(v.literal("dineIn"), v.literal("takeaway"))), // import
        lines: v.array(
          v.object({
            itemId: v.id("items"),
            quantity: v.number(),
            unitPrice: v.optional(v.number()), // copied at booking time; import: absent for a voucher dish
            selections: v.array(v.object({ groupId: v.string(), choiceIds: v.array(v.string()) })),
          }),
        ),
      }),
    ),
    total: v.optional(v.number()), // import: absent without prices
  })
    .index("by_service", ["serviceId"])
    .index("by_user", ["userId"])
    .index("by_contact", ["contact"]), // attaches imported bookings to an account at its first login

  // Emails kept instead of sent, on a backend without a Resend key (development).
  devOutbox: defineTable({ to: v.array(v.string()), subject: v.string(), text: v.string() }),

  pushSubscriptions: defineTable({
    userId: v.id("users"),
    endpoint: v.string(),
    keys: v.object({ p256dh: v.string(), auth: v.string() }),
  }).index("by_user", ["userId"]),
});
