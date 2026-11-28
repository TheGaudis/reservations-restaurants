import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

type Ctx = QueryCtx | MutationCtx;

/** Data of the `ConvexError` thrown by the checks below; the client branches on `code`. */
export type AccessError = { code: "unauthenticated" | "forbidden" };

function accessError(code: AccessError["code"]): ConvexError<AccessError> {
  return new ConvexError({ code });
}

/** Who may call a function: any account, staff (staff or admin), or admins alone. */
export type AccessLevel = "user" | "staff" | "admin";

/** The signed-in user, or `null` for an anonymous caller or an account that no longer exists. */
export async function currentUser(ctx: Ctx): Promise<Doc<"users"> | null> {
  const userId = await getAuthUserId(ctx);
  return userId === null ? null : await ctx.db.get("users", userId);
}

/** Whether the account runs the restaurants. It names the roles that do: a role added later is not staff by default. */
export function isStaff(user: Doc<"users">): boolean {
  return user.role === "staff" || user.role === "admin";
}

/**
 * The one decision of who may call a function, from the account as the database holds it now: a session and an
 * agent connection both come through here, so a demoted account loses its access on its next call either way.
 * `null` is a caller without an account, or one whose account no longer exists.
 */
export function requireAccess(user: Doc<"users"> | null, level: AccessLevel): Doc<"users"> {
  if (user === null) throw accessError("unauthenticated");
  if (level === "staff" && !isStaff(user)) throw accessError("forbidden");
  if (level === "admin" && user.role !== "admin") throw accessError("forbidden");
  return user;
}

export async function requireUser(ctx: Ctx): Promise<Doc<"users">> {
  return requireAccess(await currentUser(ctx), "user");
}

export async function requireStaff(ctx: Ctx): Promise<Doc<"users">> {
  return requireAccess(await currentUser(ctx), "staff");
}

export async function requireAdmin(ctx: Ctx): Promise<Doc<"users">> {
  return requireAccess(await currentUser(ctx), "admin");
}
