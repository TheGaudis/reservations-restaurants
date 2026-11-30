import { v } from "convex/values";

import { api, internal } from "./_generated/api.js";
import { myBooking } from "./bookings.ts";
import { agentTool, type AgentTools } from "./mcpTool.ts";
import { lineInput } from "./orders.ts";
import { publicRestaurant } from "./restaurants.ts";
import { guests } from "./schema.ts";
import { publicService } from "./services.ts";
import { agentSession } from "./telemetry.ts";

// What any account does from an agent: read what is open, and book or order for itself. No argument says whose
// booking: it is always the connected account's, found by the day.

const READ = { readOnlyHint: true, openWorldHint: false };
const WRITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

const GUESTS_HELP =
  "`guests` counts the people by the price they pay: `students`, `staff` and `externals` (guests from outside the school), whole numbers adding up to at least 1.";
const OBSERVATION_HELP =
  "`observation` is free text read by the staff (an allergy, a shared table), up to 300 characters; an empty string for none.";
const LINES_HELP =
  "`lines` lists the items: `itemId` from get_day, `quantity` (1 to 20), and `selections`, one `{ groupId, choiceIds }` per option group of the item that has a choice, within the group's `min` and `max`.";

export const dinerTools: AgentTools = {
  list_restaurants: agentTool({
    description:
      "List the school's restaurants: `slug` (how every other tool names a restaurant), name, description, default prices per seat in euro cents, and the modes it opens days in (`menu`: seats booked at table; `items`: takeaway dishes ordered by the portion).",
    args: {},
    returns: v.object({ restaurants: v.array(publicRestaurant) }),
    annotations: READ,
    scope: "bookings:read",
    handler: async (ctx) => ({ restaurants: await ctx.runQuery(api.restaurants.list, {}) }),
  }),

  list_open_days: agentTool({
    description:
      "List the published days of one restaurant (by slug) or of both, from the date `from` on, up to `to` when given; dates are ISO `YYYY-MM-DD` in Europe/Paris. Each day has its id, status (`open` or `cancelled`), theme, note, `closesAt` (Unix time in milliseconds after which a diner can no longer book, change or cancel) and its offer: a menu with capacity, seats booked and prices per seat, or items with price and portions left. Money is in euro cents.",
    args: { from: v.string(), to: v.optional(v.string()), restaurant: v.optional(v.string()) },
    returns: v.object({ days: v.array(publicService) }),
    annotations: READ,
    scope: "bookings:read",
    handler: async (ctx, args) => ({ days: await ctx.runQuery(api.services.list, args) }),
  }),

  get_day: agentTool({
    description:
      "The published day of a restaurant (by slug) on a date (ISO `YYYY-MM-DD`, Europe/Paris), as list_open_days shows it, with the option groups of each item; `day` is null when the restaurant does not open that day. Use its `id` as `serviceId` to book or order.",
    args: { restaurant: v.string(), date: v.string() },
    returns: v.object({ day: v.union(publicService, v.null()) }),
    annotations: READ,
    scope: "bookings:read",
    handler: async (ctx, args) => ({ day: await ctx.runQuery(api.services.get, args) }),
  }),

  list_my_bookings: agentTool({
    description:
      "The bookings and orders of the connected account, cancelled ones included, most recent day first: status, observation, total in euro cents, seats and guests (menu) or order lines (items), and the day (restaurant slug, date, status, `closesAt` in Unix milliseconds).",
    args: {},
    returns: v.object({ bookings: v.array(myBooking) }),
    annotations: READ,
    scope: "bookings:read",
    handler: async (ctx, _args, user) => ({
      bookings: await ctx.runQuery(internal.bookings.agentMine, { user }),
    }),
  }),

  book_menu: agentTool({
    description: `Book seats for the connected account on a \`menu\` day (\`serviceId\` from get_day or list_open_days), before its \`closesAt\`. One active booking per account and day: to change it, use change_my_booking. ${GUESTS_HELP} ${OBSERVATION_HELP} The total is computed at the day's prices. Refused, among others, with \`full\` (and \`remaining\` seats), \`alreadyBooked\`, \`tooLate\`, \`profileIncomplete\` (the account has no name yet: the person sets it on the site).`,
    args: { serviceId: v.id("services"), guests, observation: v.string() },
    returns: v.object({ bookingId: v.id("bookings") }),
    annotations: WRITE,
    scope: "bookings:write",
    handler: async (ctx, args, user) => ({
      bookingId: await ctx.runMutation(internal.bookings.agentBook, {
        ...args,
        user,
        session: await agentSession(user),
      }),
    }),
  }),

  change_my_booking: agentTool({
    description: `Replace the people and the observation of the connected account's active booking on a \`menu\` day (\`serviceId\`), before its \`closesAt\`. ${GUESTS_HELP} ${OBSERVATION_HELP}`,
    args: { serviceId: v.id("services"), guests, observation: v.string() },
    annotations: { ...WRITE, idempotentHint: true },
    scope: "bookings:write",
    handler: async (ctx, args, user) => {
      await ctx.runMutation(internal.bookings.agentUpdate, {
        ...args,
        user,
        session: await agentSession(user),
      });
      return "Booking changed.";
    },
  }),

  place_order: agentTool({
    description: `Order items of a takeaway (\`items\`) day for the connected account (\`serviceId\` from get_day), before its \`closesAt\`. One active order per account and day: to change it, use change_my_order. ${LINES_HELP} ${OBSERVATION_HELP} Each line is charged at the item's price in euro cents. Refused, among others, with \`soldOut\` (with \`itemId\` and the portions \`left\`), \`alreadyBooked\`, \`invalidSelections\`, \`tooLate\`.`,
    args: { serviceId: v.id("services"), lines: v.array(lineInput), observation: v.string() },
    returns: v.object({ bookingId: v.id("bookings") }),
    annotations: WRITE,
    scope: "bookings:write",
    handler: async (ctx, args, user) => ({
      bookingId: await ctx.runMutation(internal.orders.agentOrder, {
        ...args,
        user,
        session: await agentSession(user),
      }),
    }),
  }),

  change_my_order: agentTool({
    description: `Replace the lines and the observation of the connected account's active order on a takeaway day (\`serviceId\`), before its \`closesAt\`. An item the order already held keeps the price it was ordered at. ${LINES_HELP} ${OBSERVATION_HELP}`,
    args: { serviceId: v.id("services"), lines: v.array(lineInput), observation: v.string() },
    annotations: { ...WRITE, idempotentHint: true },
    scope: "bookings:write",
    handler: async (ctx, args, user) => {
      await ctx.runMutation(internal.orders.agentUpdate, {
        ...args,
        user,
        session: await agentSession(user),
      });
      return "Order changed.";
    },
  }),

  cancel_my_booking: agentTool({
    description:
      "Cancel the connected account's active booking or order on a day (`serviceId`), before its `closesAt`; its seats or portions are freed. It stays in list_my_bookings as cancelled.",
    args: { serviceId: v.id("services") },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    scope: "bookings:write",
    handler: async (ctx, args, user) => {
      await ctx.runMutation(internal.bookings.agentCancel, {
        ...args,
        user,
        session: await agentSession(user),
      });
      return "Booking cancelled.";
    },
  }),
};
