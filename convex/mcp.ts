import { getAuthUserId } from "@convex-dev/auth/server";
import { createTool, McpServer } from "@convex-dev/mcp";
import type { Auth, GenericDataModel, GenericQueryCtx } from "convex/server";
import { v } from "convex/values";

import { components, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { env } from "./_generated/server.js";
import { role } from "./schema.ts";

// Spike: an MCP endpoint with one read-only tool, signed in through Convex Auth.

const tool = createTool<Id<"users">>();

export const mcp: McpServer<Id<"users">> = new McpServer(components.mcp, {
  name: "reservations",
  title: "Réservations",
  version: "0.0.0",
  consentUrl: `${env.SITE_URL ?? "https://site-url-unset.invalid"}/connect`,
  deviceFlow: false,
  scopes: { "account:read": "Voir votre compte" },
  tools: {
    get_my_account: tool({
      description: "The name and role of the account this agent is connected as.",
      args: {},
      returns: v.object({ name: v.string(), role }),
      annotations: { readOnlyHint: true },
      scope: "account:read",
      handler: (ctx, _args, user) => ctx.runQuery(internal.mcpTools.account, { user }),
    }),
  },
});

// The component types the context as `{ auth }` and passes the whole one; Convex Auth v2 needs `runQuery` to
// resolve the session.
type AuthCtx = { auth: Auth; runQuery: GenericQueryCtx<GenericDataModel>["runQuery"] };

export const { getAuthRequest, authorize, listConnections, revokeConnection, createApiKey } =
  mcp.api({ getUserId: (ctx) => getAuthUserId(ctx as AuthCtx) });

export const { createApiKeyForUser } = mcp.internalApi();
