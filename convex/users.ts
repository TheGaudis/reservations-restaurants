import { ConvexError, v } from "convex/values";

import { components } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { env, internalMutation } from "./_generated/server.js";
import { currentUser } from "./access.ts";
import { publicQuery, userMutation } from "./functions.ts";
import { role } from "./schema.ts";

const NAME_MAX_LENGTH = 80;
const CLASS_MAX_LENGTH = 40;

/** Data of the `ConvexError` thrown when an account signs in with an address outside the school domains. */
export type DomainError = { code: "domainNotAllowed" };

/**
 * Domains whose addresses may hold an account, from the `ALLOWED_EMAIL_DOMAINS` variable of the deployment
 * (comma-separated). Unset, nobody signs in: an open sign-up must be a decision, not an oversight.
 */
function allowedDomains(): string[] {
  return (env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((domain) => domain.trim().toLowerCase())
    .filter((domain) => domain !== "");
}

export function isAllowedEmail(email: string, domains: readonly string[]): boolean {
  const at = email.lastIndexOf("@");
  return at > 0 && domains.includes(email.slice(at + 1).toLowerCase());
}

const signInMethod = v.object({ name: v.literal("emailPassword"), profile: v.object({}) });

/** Called by Convex Auth at sign-up, before the address is confirmed: it does not know the address yet. */
export const createUser = internalMutation({
  args: { method: signInMethod },
  returns: v.id("users"),
  handler: async (ctx): Promise<Id<"users">> =>
    await ctx.db.insert("users", { name: "", email: "", role: "user", notifyNewDays: false }),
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
    const user = await ctx.db.get("users", userId);
    if (user !== null && user.email !== email) await ctx.db.patch("users", userId, { email });
    return null;
  },
});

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
      notifyNewDays: v.boolean(),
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
      notifyNewDays: user.notifyNewDays,
    };
  },
});

/** Data of the `ConvexError` thrown for a profile the form should not have sent. */
export type ProfileError = { code: "invalidProfile"; field: "name" | "className" };

/** The caller's name and class, as their bookings will copy them. */
export const updateProfile = userMutation({
  args: { name: v.string(), className: v.string() },
  handler: async (ctx, args) => {
    const name = args.name.trim();
    const className = args.className.trim();
    if (name === "" || name.length > NAME_MAX_LENGTH) {
      throw new ConvexError<ProfileError>({ code: "invalidProfile", field: "name" });
    }
    if (className.length > CLASS_MAX_LENGTH) {
      throw new ConvexError<ProfileError>({ code: "invalidProfile", field: "className" });
    }
    await ctx.db.patch("users", ctx.user._id, {
      name,
      ...(className === "" ? {} : { className }),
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
