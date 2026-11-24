import type { RegisteredMutation, RegisteredQuery } from "convex/server";
import type { ObjectType, PropertyValidators } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { requireAdmin, requireStaff, requireUser } from "./access.ts";

// Every Convex function of the app is declared with one of the builders below, so that its access level is in its
// declaration and checked before its handler runs. Lint forbids `query` and `mutation` anywhere else.

type Guard = (ctx: QueryCtx | MutationCtx) => Promise<Doc<"users">>;

type Definition<Ctx, Args extends PropertyValidators, Output> = {
  args: Args;
  handler: (ctx: Ctx & { user: Doc<"users"> }, args: ObjectType<Args>) => Output;
};

// The two casts below: Convex types a handler's arguments with a conditional type that TypeScript cannot resolve
// while `Args` is still generic. Convex validates the arguments against `definition.args` before the handler runs,
// which is what `ObjectType<Args>` describes.

function guardedQuery(guard: Guard) {
  return <Args extends PropertyValidators, Output>(
    definition: Definition<QueryCtx, Args, Output>,
  ) => {
    const args: PropertyValidators = definition.args;
    return query({
      args,
      handler: async (ctx, handlerArgs) =>
        await definition.handler(
          { ...ctx, user: await guard(ctx) },
          handlerArgs as ObjectType<Args>,
        ),
    }) as RegisteredQuery<"public", ObjectType<Args>, Promise<Awaited<Output>>>;
  };
}

function guardedMutation(guard: Guard) {
  return <Args extends PropertyValidators, Output>(
    definition: Definition<MutationCtx, Args, Output>,
  ) => {
    const args: PropertyValidators = definition.args;
    return mutation({
      args,
      handler: async (ctx, handlerArgs) =>
        await definition.handler(
          { ...ctx, user: await guard(ctx) },
          handlerArgs as ObjectType<Args>,
        ),
    }) as RegisteredMutation<"public", ObjectType<Args>, Promise<Awaited<Output>>>;
  };
}

/** Readable by anyone, signed in or not: it must build its result field by field and never return a booking. */
export const publicQuery = query;

export const userQuery = guardedQuery(requireUser);
export const staffQuery = guardedQuery(requireStaff);
export const adminQuery = guardedQuery(requireAdmin);

export const userMutation = guardedMutation(requireUser);
export const staffMutation = guardedMutation(requireStaff);
export const adminMutation = guardedMutation(requireAdmin);
