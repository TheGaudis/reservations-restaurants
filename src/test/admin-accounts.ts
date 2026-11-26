import type { Account } from "@/features/admin/accounts";

// Test double: only the backend mints an `Id<"users">`, a branded string.
const idOf = (key: string) => `${key}-id` as Account["id"];

/** The admin of `account("admin")`, as `admin.accounts` lists it. Free of Vitest: stories import it too. */
export const OWN_ADMIN: Account = {
  id: idOf("admin"),
  name: "Camille Martin",
  email: "admin@example.test",
  className: "2 MHR",
  tier: "student",
  role: "admin",
};

/** A few accounts as `admin.accounts` answers: one of each role, one without a name yet, by name. */
export const SAMPLE_ACCOUNTS: Account[] = [
  {
    id: idOf("unnamed"),
    name: "",
    email: "nouveau@example.test",
    className: null,
    tier: null,
    role: "user",
  },
  OWN_ADMIN,
  {
    id: idOf("elodie"),
    name: "Élodie Roux",
    email: "elodie.roux@example.test",
    className: "1 CAP",
    tier: "student",
    role: "user",
  },
  {
    id: idOf("florian"),
    name: "Florian Durand",
    email: "florian.durand@example.test",
    className: "Hôtellerie",
    tier: "staff",
    role: "staff",
  },
];
