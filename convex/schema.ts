import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Money is integer cents. Days are ISO strings `YYYY-MM-DD`, Paris time. Instants are milliseconds since the epoch.

/** `user` books for themself; `staff` runs the services of both restaurants; `admin` also assigns roles. */
export const role = v.union(v.literal("user"), v.literal("staff"), v.literal("admin"));

/** Price of one seat, in cents, by who sits on it. `external` is a guest from outside the school. */
export const prices = v.object({ student: v.number(), staff: v.number(), external: v.number() });

/** People of one booking, counted by the price they pay. Each is a whole number, zero or more. */
export const guests = v.object({ students: v.number(), staff: v.number(), externals: v.number() });

export default defineSchema({
  // Created by Convex Auth at sign-up through `users.createUser`.
  users: defineTable({
    /** Last and first name as typed in the profile. Empty until then, and booking is refused meanwhile. */
    name: v.string(),
    /** Confirmed school address, lowercase. Empty until the emailed link is opened; never changes afterwards. */
    email: v.string(),
    /** Class of a student or department of a staff member, free text. Absent when not given. */
    className: v.optional(v.string()),
    /** Every account starts as `user`. */
    role,
  }).index("by_email", ["email"]),

  // The two restaurants, created by `seed.restaurants`. None is added or removed by the site.
  restaurants: defineTable({
    /** Its name in URLs (`pedagogique`, `aristide`). Never changes: links and bookmarks hold it. */
    slug: v.string(),
    name: v.string(),
    /** One or two sentences shown under the name. */
    description: v.string(),
    /** Copied into each service when it opens; changing them leaves the services already open as they are. */
    defaultPrices: prices,
  }).index("by_slug", ["slug"]),

  // One restaurant open on one day. At most one per restaurant and day, cancelled ones included: Convex has no
  // unique constraint, the mutation that opens a day checks the index.
  services: defineTable({
    restaurantId: v.id("restaurants"),
    /** The day of the meal. */
    date: v.string(),
    /** Optional title of the day (« Semaine italienne »). Empty when there is none. */
    theme: v.string(),
    /** Optional practical line shown with the menu (a time, an instruction). Empty when there is none. */
    note: v.string(),
    /** Instant from which a `user` can no longer book, edit or cancel. Staff still can. */
    closesAt: v.number(),
    /** A cancelled service stays in the table, and its day cannot be opened again. */
    status: v.union(v.literal("open"), v.literal("cancelled")),
    detail: v.object({
      /** How the day works: one menu eaten on site, booked by the seat. The only mode so far. */
      mode: v.literal("menu"),
      /** The dishes, as free text. */
      menu: v.string(),
      /** Seats on offer. */
      capacity: v.number(),
      /**
       * Seats of the active bookings. Written only by the booking mutations, in the transaction that writes the
       * booking, and never above `capacity`. Public pages read this instead of the bookings.
       */
      seatsBooked: v.number(),
      /** The restaurant's prices on the day the service opened. */
      prices,
    }),
  }).index("by_restaurant_date", ["restaurantId", "date"]),

  // At most one active booking per account and service; the booking mutation checks it.
  bookings: defineTable({
    serviceId: v.id("services"),
    /** The account that booked. Nobody else reads or changes the booking through the site yet. */
    userId: v.id("users"),
    /** The three below are copied from the account when it books, and do not follow the profile afterwards. */
    name: v.string(),
    /** Empty when the account has no class. */
    className: v.string(),
    /** The account's address. */
    contact: v.string(),
    /** Free text for the staff (an allergy, a shared table). Empty when there is none. */
    observation: v.string(),
    /** Cancelling sets this and frees the seats; the booking stays. */
    status: v.union(v.literal("active"), v.literal("cancelled")),
    detail: v.object({
      mode: v.literal("menu"),
      /** Sum of `guests`, at least 1: what the booking takes from the capacity. */
      seats: v.number(),
      guests,
    }),
    /** Amount to pay on site, in cents: `guests` at the service's prices when the booking was last written. */
    total: v.number(),
  })
    .index("by_service", ["serviceId"])
    .index("by_user", ["userId"]),

  // Emails kept instead of sent, on a backend without a Resend key (development).
  devOutbox: defineTable({ to: v.array(v.string()), subject: v.string(), text: v.string() }),
});
