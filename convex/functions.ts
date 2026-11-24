import { customCtx, customMutation, customQuery } from "convex-helpers/server/customFunctions";

import { mutation, query } from "./_generated/server.js";
import { requireAdmin, requireStaff, requireUser } from "./access.ts";

// Every Convex function of the app is declared with one of the builders below, so that its access level is in its
// declaration and checked before its handler runs. Lint forbids `query` and `mutation` anywhere else. A guarded
// handler reads the caller's account as `ctx.user`.

/** Readable by anyone, signed in or not: it must build its result field by field and never return a booking. */
export const publicQuery = query;

export const userQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ user: await requireUser(ctx) })),
);
export const staffQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ user: await requireStaff(ctx) })),
);
export const adminQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ user: await requireAdmin(ctx) })),
);

export const userMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ user: await requireUser(ctx) })),
);
export const staffMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ user: await requireStaff(ctx) })),
);
export const adminMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ user: await requireAdmin(ctx) })),
);
