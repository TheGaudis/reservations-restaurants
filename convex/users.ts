import { ConvexError, v } from "convex/values";

import { components } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { internalMutation, type MutationCtx } from "./_generated/server.js";
import { currentUser } from "./access.ts";
import { allowedDomains, isAllowedEmail, type DomainError } from "./domains.ts";
import { publicQuery, userMutation } from "./functions.ts";
import { role, tier } from "./schema.ts";

/** Longest name, of a profile or typed by staff on a booking. */
export const NAME_MAX_LENGTH = 80;
/** Longest class or department, of a profile or typed by staff on a booking. */
export const CLASS_MAX_LENGTH = 40;

const signInMethod = v.object({ name: v.literal("emailPassword"), profile: v.object({}) });

/** Called by Convex Auth at sign-up, before the address is confirmed: it does not know the address yet. */
export const createUser = internalMutation({
  args: { method: signInMethod },
  returns: v.id("users"),
  handler: async (ctx): Promise<Id<"users">> =>
    await ctx.db.insert("users", { name: "", email: "", role: "user" }),
});

/**
 * Called by Convex Auth each time a session opens, the first time right after the address is confirmed. Throwing
 * refuses the sign-in.
 */
export const onSignIn = internalMutation({
  args: { method: signInMethod, userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }): Promise<null> => {
    const email: string | null = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      {
        userId,
      },
    );
    if (email === null || !isAllowedEmail(email, allowedDomains())) {
      throw new ConvexError<DomainError>({ code: "domainNotAllowed" });
    }
    const address = email.toLowerCase();
    const user = await ctx.db.get("users", userId);
    // Convex Auth keeps its own record of the account: without this, a removed account would still open sessions
    // that no function recognises.
    if (user === null) throw new ConvexError<RemovedError>({ code: "accountRemoved" });
    if (user.email !== address) await ctx.db.patch("users", userId, { email: address });
    return null;
  },
});

/** Data of the `ConvexError` thrown at the sign-in of an account that was removed. */
export type RemovedError = { code: "accountRemoved" };

/**
 * Removes an account with what Convex Auth holds for it: its address, so that it can sign up again, and its
 * sessions. Deleting the `users` document alone leaves an account that still signs in and is nobody.
 */
export async function removeAccount(ctx: MutationCtx, userId: Id<"users">): Promise<void> {
  const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId });
  await ctx.runMutation(components.auth.public.revokeSessions, {
    sessionIds: sessions.map((session) => session.sessionId),
  });
  await ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, { userId });
  await ctx.db.delete("users", userId);
}

/** The caller's own account, or `null` when nobody is signed in. */
export const me = publicQuery({
  args: {},
  returns: v.union(
    v.object({
      id: v.id("users"),
      name: v.string(),
      email: v.string(),
      className: v.union(v.string(), v.null()),
      role,
      tier: v.union(tier, v.null()),
    }),
    v.null(),
  ),
  handler: async (ctx) => {
    const user = await currentUser(ctx);
    if (user === null) return null;
    return {
      id: user._id,
      name: user.name,
      email: user.email,
      className: user.className ?? null,
      role: user.role,
      tier: user.tier ?? null,
    };
  },
});

/** Data of the `ConvexError` thrown for a profile the form should not have sent. */
export type ProfileError = { code: "invalidProfile"; field: "name" | "className" };

/** The caller's name, class and tier. Bookings read the name and class from the account when shown. */
export const updateProfile = userMutation({
  args: { name: v.string(), className: v.string(), tier },
  handler: async (ctx, args) => {
    const name = args.name.trim();
    const className = args.className.trim();
    if (name === "" || name.length > NAME_MAX_LENGTH) {
      throw new ConvexError<ProfileError>({ code: "invalidProfile", field: "name" });
    }
    if (className.length > CLASS_MAX_LENGTH) {
      throw new ConvexError<ProfileError>({ code: "invalidProfile", field: "className" });
    }
    // An empty class removes the field.
    await ctx.db.patch("users", ctx.user._id, {
      name,
      className: className === "" ? undefined : className,
      tier: args.tier,
    });
    return null;
  },
});

/** Domains whose addresses may hold an account, for the sign-up form to say so before sending anything. */
export const signUpDomains = publicQuery({
  args: {},
  returns: v.array(v.string()),
  handler: () => allowedDomains(),
});

const UNCONFIRMED_LIFETIME_MS = 24 * 3600 * 1000;

/**
 * Deletes the accounts whose address was never confirmed: Convex Auth creates the account at sign-up and nothing
 * removes it when the emailed link is never opened. Such an account has no address, so no session and no booking.
 * Run daily by `crons.ts`.
 */
export const purgeUnconfirmed = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx): Promise<number> => {
    const before = Date.now() - UNCONFIRMED_LIFETIME_MS;
    const unconfirmed = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", "").lt("_creationTime", before))
      .take(500);
    for (const user of unconfirmed) await ctx.db.delete("users", user._id);
    return unconfirmed.length;
  },
});

/**
 * Gives a role to the account of `email`. Internal: run from the CLI (`convex run users:setRole`) to name the first
 * admin of a deployment, and by the E2E tests. Admins change roles from the site afterwards.
 */
export const setRole = internalMutation({
  args: { email: v.string(), role },
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", args.email.toLowerCase()))
      .unique();
    if (user === null) throw new Error(`No account for ${args.email}`);
    await ctx.db.patch("users", user._id, { role: args.role });
    return null;
  },
});
