import { v } from "convex/values";

import { currentUser } from "./access.ts";
import { publicQuery } from "./functions.ts";
import { role } from "./schema.ts";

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
