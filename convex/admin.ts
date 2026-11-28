import { ConvexError, v } from "convex/values";

import { adminMutationTwins, adminQueryTwins } from "./functions.ts";
import { prices, role, tier } from "./schema.ts";
import { PRICE_MAX } from "./services.ts";

// What only an admin does: the roles of the accounts, and the texts and default prices of the restaurants.

/** Longest name of a restaurant. */
const RESTAURANT_NAME_MAX_LENGTH = 60;
/** Longest description of a restaurant. */
const RESTAURANT_DESCRIPTION_MAX_LENGTH = 300;

/** Data of the `ConvexError` a refused admin change throws; the screen shows a sentence per `code`. */
export type AdminError = {
  code:
    | "accountNotFound"
    | "lastAdmin"
    | "restaurantNotFound"
    | "nameRequired"
    | "nameTooLong"
    | "descriptionTooLong"
    | "invalidPrices";
};

function refuse(code: AdminError["code"]): never {
  throw new ConvexError<AdminError>({ code });
}

/**
 * Every account with a confirmed address, by name then address: a school's worth, a few hundred at most, so the
 * screen gets them all and searches them itself. An account that has not given its name yet comes first, with an
 * empty name.
 */
export const accountView = v.object({
  id: v.id("users"),
  name: v.string(),
  email: v.string(),
  className: v.union(v.string(), v.null()),
  tier: v.union(tier, v.null()),
  role,
});

export const [accounts, agentAccounts] = adminQueryTwins({
  args: {},
  returns: v.array(accountView),
  handler: async (ctx) => {
    const users = await ctx.db.query("users").collect();
    return users
      .filter((user) => user.email !== "")
      .toSorted((a, b) => a.name.localeCompare(b.name, "fr") || a.email.localeCompare(b.email))
      .map((user) => ({
        id: user._id,
        name: user.name,
        email: user.email,
        className: user.className ?? null,
        tier: user.tier ?? null,
        role: user.role,
      }));
  },
});

/**
 * Changes the role of an account, the caller's own included. The site always keeps one admin: the last one cannot
 * lose the role. The admins are counted in the same transaction as the change, so two admins who demote each other
 * at the same moment cannot both succeed: Convex runs the second again after the first, and it then finds one admin.
 */
export const [setRole, agentSetRole] = adminMutationTwins({
  args: { userId: v.id("users"), role },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await ctx.db.get("users", args.userId);
    if (user === null || user.email === "") refuse("accountNotFound");
    if (user.role === args.role) return null;
    if (user.role === "admin") {
      // A school's worth of accounts: a scan.
      const admins = (await ctx.db.query("users").collect()).filter(
        (candidate) => candidate.role === "admin",
      );
      if (admins.length <= 1) refuse("lastAdmin");
    }
    await ctx.db.patch("users", user._id, { role: args.role });
    return null;
  },
});

/**
 * Changes the name, description and default prices of a restaurant; its slug stays, links hold it. The prices are
 * copied into the services opened from now on: a service already open keeps its own.
 */
export const [updateRestaurant, agentUpdateRestaurant] = adminMutationTwins({
  args: { slug: v.string(), name: v.string(), description: v.string(), defaultPrices: prices },
  returns: v.null(),
  handler: async (ctx, args) => {
    const restaurant = await ctx.db
      .query("restaurants")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (restaurant === null) refuse("restaurantNotFound");
    const name = args.name.trim();
    const description = args.description.trim();
    if (name === "") refuse("nameRequired");
    if (name.length > RESTAURANT_NAME_MAX_LENGTH) refuse("nameTooLong");
    if (description.length > RESTAURANT_DESCRIPTION_MAX_LENGTH) refuse("descriptionTooLong");
    const { student, staff, external } = args.defaultPrices;
    if (
      [student, staff, external].some(
        (cents) => !Number.isInteger(cents) || cents < 0 || cents > PRICE_MAX,
      )
    ) {
      refuse("invalidPrices");
    }
    await ctx.db.patch("restaurants", restaurant._id, {
      name,
      description,
      defaultPrices: { student, staff, external },
    });
    return null;
  },
});
