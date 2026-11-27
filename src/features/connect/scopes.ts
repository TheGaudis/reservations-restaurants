import { hasRole, type Role } from "@/features/session/me";

/** The role an account needs for a scope to give an agent anything. The server checks it again on every tool call. */
const SCOPE_ROLES: Partial<Record<string, Role>> = {
  "bookings:read": "user",
  "bookings:write": "user",
  "staff:read": "staff",
  "staff:write": "staff",
  "admin:read": "admin",
  "admin:write": "admin",
};

/** How a scope asked by an agent reads on the consent page for an account with `role`. */
export interface ScopeView {
  name: string;
  /** `false`: the account's role does not allow it, so it would grant nothing. Unknown scopes count as available. */
  available: boolean;
  /** The agent could change data: worth a warning. */
  writes: boolean;
}

export function scopeView(name: string, role: Role): ScopeView {
  const required = SCOPE_ROLES[name];
  return {
    name,
    available: required === undefined || hasRole(role, required),
    writes: name.endsWith(":write"),
  };
}
