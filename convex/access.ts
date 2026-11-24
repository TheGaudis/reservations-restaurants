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
  const identity = await ctx.auth.getUserIdentity();
  if (identity === null) return null;
  // Convex Auth writes the subject as `userId|sessionId`.
  const [id = ""] = identity.subject.split("|");
  const userId = ctx.db.normalizeId("users", id);
  return userId === null ? null : await ctx.db.get("users", userId);
}

export async function requireUser(ctx: Ctx): Promise<Doc<"users">> {
  const user = await currentUser(ctx);
  if (user === null) throw accessError("unauthenticated");
  return user;
}

export async function requireStaff(ctx: Ctx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role === "user") throw accessError("forbidden");
  return user;
}

export async function requireAdmin(ctx: Ctx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") throw accessError("forbidden");
  return user;
}
