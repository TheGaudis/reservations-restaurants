import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

// What each scope lets an agent do, written by the app: the description the server sends is not shown.

const bookingsRead = defineMessage({
  id: "connect.scope.bookings.read",
  defaultMessage: "Voir les restaurants, les jours ouverts et vos réservations",
  description: "autorisation demandée par un agent IA (portée bookings:read)",
});
const bookingsWrite = defineMessage({
  id: "connect.scope.bookings.write",
  defaultMessage: "Réserver, commander, modifier ou annuler vos réservations",
  description: "autorisation demandée par un agent IA (portée bookings:write)",
});
const staffRead = defineMessage({
  id: "connect.scope.staff.read",
  defaultMessage:
    "Voir tous les jours, brouillons compris, les réservations de chacun et les comptes",
  description: "autorisation demandée par un agent IA (portée staff:read), réservée à l'équipe",
});
const staffWrite = defineMessage({
  id: "connect.scope.staff.write",
  defaultMessage:
    "Créer, modifier, publier ou annuler des jours, gérer les plats et les réservations de chacun",
  description: "autorisation demandée par un agent IA (portée staff:write), réservée à l'équipe",
});
const adminRead = defineMessage({
  id: "connect.scope.admin.read",
  defaultMessage: "Voir la liste des comptes",
  description: "autorisation demandée par un agent IA (portée admin:read), réservée aux admins",
});
const adminWrite = defineMessage({
  id: "connect.scope.admin.write",
  defaultMessage: "Changer le rôle d'un compte et les informations d'un restaurant",
  description: "autorisation demandée par un agent IA (portée admin:write), réservée aux admins",
});

const SCOPE_LABELS: Partial<Record<string, MessageDescriptor>> = {
  "bookings:read": bookingsRead,
  "bookings:write": bookingsWrite,
  "staff:read": staffRead,
  "staff:write": staffWrite,
  "admin:read": adminRead,
  "admin:write": adminWrite,
};

/** What a scope lets an agent do, in a sentence; an unknown scope shows its own name. */
export function scopeLabel(intl: IntlShape, name: string): string {
  const label = SCOPE_LABELS[name];
  return label === undefined ? name : intl.formatMessage(label);
}
