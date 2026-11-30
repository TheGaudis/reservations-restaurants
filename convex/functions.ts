import { vMcpUser } from "@convex-dev/mcp";
import { customCtx, customMutation, customQuery } from "convex-helpers/server/customFunctions";
import {
  ConvexError,
  v,
  type GenericValidator,
  type Infer,
  type ObjectType,
  type PropertyValidators,
} from "convex/values";

import type { Doc } from "./_generated/dataModel.js";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server.js";
import {
  requireAccess,
  requireAdmin,
  requireStaff,
  requireUser,
  type AccessLevel,
} from "./access.ts";
import type { Via } from "./telemetry.ts";

const SITE: Via = "site";
const AGENT: Via = "agent";

// Every Convex function of the app is declared with one of the builders below, so that its access level is in its
// declaration and checked before its handler runs. Lint forbids `query` and `mutation` anywhere else. A guarded
// handler reads the caller's account as `ctx.user`, and where the call comes from as `ctx.via`.

/** Readable by anyone, signed in or not: it must build its result field by field and never return a booking. */
export const publicQuery = query;

export const userQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ user: await requireUser(ctx), via: SITE })),
);
export const staffQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ user: await requireStaff(ctx), via: SITE })),
);
export const adminQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ user: await requireAdmin(ctx), via: SITE })),
);

export const userMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ user: await requireUser(ctx), via: SITE })),
);
export const staffMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ user: await requireStaff(ctx), via: SITE })),
);
export const adminMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ user: await requireAdmin(ctx), via: SITE })),
);

// An agent connected through the MCP endpoint (`mcp.ts`) calls the same handlers as the screens, through internal
// twins: a tool runs in an HTTP action, which has no session, and passes the account the connection was approved
// by as `user`. The twin reads that account and checks it with `requireAccess`, as a session is checked, then
// checks that the connection was granted the scope of the call: a tool wired to the wrong scope is refused here.

/** Scopes an agent connection may be granted; `mcp.ts` describes them on the consent page. */
export type AgentScope =
  | "bookings:read"
  | "bookings:write"
  | "staff:read"
  | "staff:write"
  | "admin:read"
  | "admin:write";

/** Data of the `ConvexError` an agent call refused for its connection's scopes throws. */
export type AgentScopeError = { code: "scopeNotGranted"; scope: AgentScope };

const SCOPES: Record<AccessLevel, { read: AgentScope; write: AgentScope }> = {
  user: { read: "bookings:read", write: "bookings:write" },
  staff: { read: "staff:read", write: "staff:write" },
  admin: { read: "admin:read", write: "admin:write" },
};

const agent = { user: vMcpUser(v.id("users")) };
type AgentUser = Infer<typeof agent.user>;

async function agentAccount(
  ctx: QueryCtx,
  connection: AgentUser,
  level: AccessLevel,
  scope: AgentScope,
): Promise<Doc<"users">> {
  const user = requireAccess(await ctx.db.get("users", connection.userId), level);
  if (!connection.scopes.includes(scope)) {
    throw new ConvexError<AgentScopeError>({ code: "scopeNotGranted", scope });
  }
  return user;
}

function agentQuery(level: AccessLevel) {
  return customQuery(internalQuery, {
    args: agent,
    input: async (ctx, { user }) => ({
      ctx: { user: await agentAccount(ctx, user, level, SCOPES[level].read), via: AGENT },
      args: {},
    }),
  });
}

function agentMutation(level: AccessLevel) {
  return customMutation(internalMutation, {
    args: agent,
    input: async (ctx, { user }) => ({
      ctx: { user: await agentAccount(ctx, user, level, SCOPES[level].write), via: AGENT },
      args: {},
    }),
  });
}

const agentUserQuery = agentQuery("user");
const agentStaffQuery = agentQuery("staff");
const agentAdminQuery = agentQuery("admin");
const agentUserMutation = agentMutation("user");
const agentStaffMutation = agentMutation("staff");
const agentAdminMutation = agentMutation("admin");

// A function an agent may call is declared once, and both versions come from that one declaration:
// `export const [book, agentBook] = userMutationTwins({ args, returns, handler })`. The screens call the first, a
// tool the second: the handler, and every rule it enforces, is the same. A twin declares `returns`, which is all
// that reaches the agent.

type Definition<Ctx, Args extends PropertyValidators, Returns extends GenericValidator> = {
  args: Args;
  returns: Returns;
  handler: (
    ctx: Ctx & { user: Doc<"users">; via: Via },
    args: ObjectType<Args>,
  ) => Promise<Infer<Returns>>;
};

export function userQueryTwins<Args extends PropertyValidators, Returns extends GenericValidator>(
  definition: Definition<QueryCtx, Args, Returns>,
) {
  return [userQuery(definition), agentUserQuery(definition)] as const;
}

export function staffQueryTwins<Args extends PropertyValidators, Returns extends GenericValidator>(
  definition: Definition<QueryCtx, Args, Returns>,
) {
  return [staffQuery(definition), agentStaffQuery(definition)] as const;
}

export function adminQueryTwins<Args extends PropertyValidators, Returns extends GenericValidator>(
  definition: Definition<QueryCtx, Args, Returns>,
) {
  return [adminQuery(definition), agentAdminQuery(definition)] as const;
}

export function userMutationTwins<
  Args extends PropertyValidators,
  Returns extends GenericValidator,
>(definition: Definition<MutationCtx, Args, Returns>) {
  return [userMutation(definition), agentUserMutation(definition)] as const;
}

export function staffMutationTwins<
  Args extends PropertyValidators,
  Returns extends GenericValidator,
>(definition: Definition<MutationCtx, Args, Returns>) {
  return [staffMutation(definition), agentStaffMutation(definition)] as const;
}

export function adminMutationTwins<
  Args extends PropertyValidators,
  Returns extends GenericValidator,
>(definition: Definition<MutationCtx, Args, Returns>) {
  return [adminMutation(definition), agentAdminMutation(definition)] as const;
}
