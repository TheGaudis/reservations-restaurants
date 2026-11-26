import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

import type { Role } from "@/features/session/me";

const user = defineMessage({
  id: "staff.users.role.user",
  defaultMessage: "Usager",
  description: "comptes : rôle d'un compte qui réserve pour lui-même, sans autre droit",
});
const staff = defineMessage({
  id: "staff.users.role.staff",
  defaultMessage: "Équipe",
  description: "comptes : rôle d'un membre de l'équipe des restaurants",
});
const admin = defineMessage({
  id: "staff.users.role.admin",
  defaultMessage: "Admin",
  description: "comptes : rôle d'un administrateur, qui gère aussi les comptes et les restaurants",
});

const ROLE_LABELS: Record<Role, MessageDescriptor> = { user, staff, admin };

/** The three roles, lowest first. */
export const ROLES: readonly Role[] = ["user", "staff", "admin"];

/** « Usager », « Équipe », « Admin ». */
export function roleLabel(intl: IntlShape, role: Role): string {
  return intl.formatMessage(ROLE_LABELS[role]);
}
