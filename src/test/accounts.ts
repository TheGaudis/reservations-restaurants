import type { Me, Role } from "@/features/session/me";

/** An account as `users.me` answers it. Free of Vitest: stories import it too. */
export function account(role: Role): Me {
  return {
    // Test double: only the backend mints an `Id<"users">`, a branded string.
    id: `${role}-id` as Me["id"],
    name: "Camille Martin",
    email: `${role}@example.test`,
    className: "2 MHR",
    role,
    tier: "student",
  };
}
