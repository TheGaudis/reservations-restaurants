import { vMcpUser } from "@convex-dev/mcp";
import { ConvexError, v } from "convex/values";

import { internalQuery } from "./_generated/server.js";
import { role } from "./schema.ts";

// Spike: what one MCP tool reads. The caller is the account the connection was approved by, never an argument
// the model chose.
export const account = internalQuery({
  args: { user: vMcpUser(v.id("users")) },
  returns: v.object({ name: v.string(), role }),
  handler: async (ctx, { user }) => {
    const doc = await ctx.db.get("users", user.userId);
    if (doc === null) throw new ConvexError("This account no longer exists.");
    return { name: doc.name, role: doc.role };
  },
});
