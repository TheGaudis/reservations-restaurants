import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Money is integer cents. Days are ISO strings `YYYY-MM-DD`, Paris time. Instants are milliseconds since the epoch.

/** `user` books for themself; `staff` runs the services of both restaurants; `admin` also assigns roles. */
export const role = v.union(v.literal("user"), v.literal("staff"), v.literal("admin"));

/**
 * Which price one's own seat costs. Unrelated to `role`, which gives rights: a teacher is `staff` whatever their
 * role.
 */
export const tier = v.union(v.literal("student"), v.literal("staff"));

/** Price of one seat, in cents, by who sits on it. `external` is a guest from outside the school. */
export const prices = v.object({ student: v.number(), staff: v.number(), external: v.number() });

/**
 * A choice to make on an item (« Garniture »): `min` to `max` of its choices. 1 and 1: one required choice; 0 and
 * the number of choices: optional extras. Ids are unique within the item; orders refer to them.
 */
export const optionGroup = v.object({
  id: v.string(),
  label: v.string(),
  min: v.number(),
  max: v.number(),
  choices: v.array(v.object({ id: v.string(), label: v.string() })),
});

/** What an order took of one option group of its item. */
export const selection = v.object({ groupId: v.string(), choiceIds: v.array(v.string()) });

/** How a menu day works: one menu eaten on site, booked by the seat. */
export const menuServiceDetail = v.object({
  mode: v.literal("menu"),
  /** The dishes, as free text. Empty, and `capacity` 0, only on a draft not filled in yet. */
  menu: v.string(),
  /** Seats on offer. The seats taken are not stored: they are the sum of the active bookings (`seats.ts`). */
  capacity: v.number(),
  /** The restaurant's prices on the day the service opened. */
  prices,
});

export const serviceStatus = v.union(v.literal("draft"), v.literal("open"), v.literal("cancelled"));

/** A takeaway day: what it sells is its rows of `items`. */
export const itemsServiceDetail = v.object({ mode: v.literal("items") });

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
    /** Price of the person's own seat. Absent until they say, in their profile or when they first book. */
    tier: v.optional(tier),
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

  // One restaurant open on one day. At most one per restaurant and day, drafts and cancelled ones included: Convex
  // has no unique constraint, the mutation that creates a day checks the index.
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
    /**
     * A day starts as a `draft`: staff alone see it, nobody books on it, and it is deleted when discarded, as long
     * as no booking row ever pointed at it. Publishing makes it `open`. A cancelled service stays in the table, and
     * its day cannot be opened again.
     */
    status: serviceStatus,
    /** When the reminders of its bookings were sent, the evening before (`reminders.ts`). Absent until then. */
    remindedAt: v.optional(v.number()),
    detail: v.union(menuServiceDetail, itemsServiceDetail),
    // Both absent on the days created before they existed, and on those the seed writes: no opener, no follower.
    /** The staff account that created the day. */
    openedBy: v.optional(v.id("users")),
    /**
     * Staff accounts that count the day as theirs, the creator first. It gives no right: every staff member still
     * changes every day.
     */
    followers: v.optional(v.array(v.id("users"))),
  }).index("by_restaurant_date", ["restaurantId", "date"]),

  // What a takeaway day sells. Removed only while no active order holds it.
  items: defineTable({
    serviceId: v.id("services"),
    name: v.string(),
    /** Price of one portion, in cents, the same for everyone. Each order line copies it. */
    price: v.number(),
    /** Portions on offer. The portions taken are the sum of the active order lines (`seats.ts`), not a field. */
    stock: v.number(),
    /** Order on the day's list, ascending. */
    position: v.number(),
    optionGroups: v.array(optionGroup),
  }).index("by_service", ["serviceId"]),

  // At most one active booking per account and service; the mutations that write a booking check it.
  bookings: defineTable({
    serviceId: v.id("services"),
    // An account or a name typed by staff, never both: the mutations that write a booking see to it.
    /**
     * The account the booking is for, which sees and changes it as its own. Its name, class and address are read
     * from it when the booking is shown, never copied here. Absent for someone without an account.
     */
    userId: v.optional(v.id("users")),
    /** Without an account: the name staff typed. */
    name: v.optional(v.string()),
    /** Without an account: the class or department staff typed, when they gave one. */
    className: v.optional(v.string()),
    /** Free text for the staff (an allergy, a shared table). Empty when there is none. */
    observation: v.string(),
    /** Cancelling sets this and frees the seats; the booking stays. */
    status: v.union(v.literal("active"), v.literal("cancelled")),
    detail: v.union(
      v.object({
        mode: v.literal("menu"),
        /** Sum of `guests`, at least 1: what the booking takes from the capacity. */
        seats: v.number(),
        guests,
      }),
      // An order of a takeaway day. Its item's name and option labels are read from the item, never copied.
      v.object({
        mode: v.literal("items"),
        lines: v.array(
          v.object({
            itemId: v.id("items"),
            quantity: v.number(),
            /** The item's price when the line was last written, in cents. */
            unitPrice: v.number(),
            /** One per option group of the item that has a choice. */
            selections: v.array(selection),
          }),
        ),
      }),
    ),
    /**
     * Amount to pay on site, in cents: `guests` at the service's prices, or the lines at their unit prices, when the
     * booking was last written.
     */
    total: v.number(),
  })
    .index("by_service", ["serviceId"])
    .index("by_user", ["userId"]),

  // Emails kept instead of sent, on a backend without a Resend key (development).
  devOutbox: defineTable({ to: v.array(v.string()), subject: v.string(), text: v.string() }),
});
