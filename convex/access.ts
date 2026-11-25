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

/** The signed-in user, or `null` for an anonymous caller or an account that no longer exists. */
export async function currentUser(ctx: Ctx): Promise<Doc<"users"> | null> {
  const userId = await getAuthUserId(ctx);
  return userId === null ? null : await ctx.db.get("users", userId);
}

export async function requireUser(ctx: Ctx): Promise<Doc<"users">> {
  const user = await currentUser(ctx);
  if (user === null) throw accessError("unauthenticated");
  return user;
}

/** Whether the account runs the restaurants. It names the roles that do: a role added later is not staff by default. */
export function isStaff(user: Doc<"users">): boolean {
  return user.role === "staff" || user.role === "admin";
}

export async function requireStaff(ctx: Ctx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (!isStaff(user)) throw accessError("forbidden");
  return user;
}

export async function requireAdmin(ctx: Ctx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") throw accessError("forbidden");
  return user;
}
