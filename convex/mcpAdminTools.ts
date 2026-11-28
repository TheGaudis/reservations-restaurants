import { v } from "convex/values";

import { internal } from "./_generated/api.js";
import { accountView } from "./admin.ts";
import { agentTool, type AgentTools } from "./mcpTool.ts";
import { prices, role } from "./schema.ts";

// What only an admin does from an agent: the roles of the accounts and the restaurants' texts and prices.

export const adminTools: AgentTools = {
  admin_list_accounts: agentTool({
    description:
      "Every account with a confirmed address, by name: id, name (empty until the person gives it), address, class, price tier and role (`user` books for themself, `staff` runs both restaurants, `admin` also assigns roles).",
    args: {},
    returns: v.object({ accounts: v.array(accountView) }),
    annotations: { readOnlyHint: true, openWorldHint: false },
    scope: "admin:read",
    handler: async (ctx, _args, user) => ({
      accounts: await ctx.runQuery(internal.admin.agentAccounts, { user }),
    }),
  }),

  admin_set_role: agentTool({
    description:
      "Set the role of an account (`userId` from admin_list_accounts): `user`, `staff` or `admin`. It takes effect on the account's next call, agents included. The last admin cannot lose the role (`lastAdmin`).",
    args: { userId: v.id("users"), role },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
    scope: "admin:write",
    handler: async (ctx, args, user) => {
      await ctx.runMutation(internal.admin.agentSetRole, { ...args, user });
      return "Role set.";
    },
  }),

  admin_update_restaurant: agentTool({
    description:
      "Replace the name (up to 60 characters), description (up to 300) and default prices per seat in euro cents (`student`, `staff`, `external`, 0 to 100000) of a restaurant, by slug. The prices apply to days created from now on; days already created keep theirs.",
    args: { slug: v.string(), name: v.string(), description: v.string(), defaultPrices: prices },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    scope: "admin:write",
    handler: async (ctx, args, user) => {
      await ctx.runMutation(internal.admin.agentUpdateRestaurant, { ...args, user });
      return "Restaurant saved.";
    },
  }),
};
