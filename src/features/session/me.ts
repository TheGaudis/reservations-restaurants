import { api } from "@convex/_generated/api";
import type { FunctionReturnType } from "convex/server";

import { liveQuery } from "@/live-query";

/** The signed-in account, `null` when nobody is signed in. Preloaded by the root route. */
export const meQuery = liveQuery(api.users.me, {});

export type Me = NonNullable<FunctionReturnType<typeof api.users.me>>;

export type Role = Me["role"];

/** Which price one's own seat costs; unrelated to the role. */
export type Tier = NonNullable<Me["tier"]>;

const RANK: Record<Role, number> = { user: 0, staff: 1, admin: 2 };

/** Whether an account with `role` may see what asks for `required`. The server checks again on every call. */
export function hasRole(role: Role, required: Role): boolean {
  return RANK[role] >= RANK[required];
}
