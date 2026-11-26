import type { AccessError } from "@convex/access";
import type { AdminError } from "@convex/admin";
import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

import { nameRequired } from "@/features/admin/restaurant-rules";
import { PRICE_MAX } from "@/features/staff/open-day-rules";
import { formatCents } from "@/intl/amounts";
import { refusalCode } from "@/refusal";

/** Why an admin change was not saved: a code of the server, or `unexpected` for anything else. */
export type AdminRefusal = AdminError["code"] | AccessError["code"] | "unexpected";

const accountNotFound = defineMessage({
  id: "staff.admin.error.accountNotFound",
  defaultMessage: "Ce compte n'existe plus.",
  description: "changement de rôle refusé : le compte a été supprimé",
});
const lastAdmin = defineMessage({
  id: "staff.admin.error.lastAdmin",
  defaultMessage:
    "C'est le dernier compte admin : donnez d'abord le rôle Admin à quelqu'un d'autre.",
  description: "changement de rôle refusé : le site doit garder au moins un administrateur",
});
const restaurantNotFound = defineMessage({
  id: "staff.admin.error.restaurantNotFound",
  defaultMessage: "Ce restaurant n'existe plus.",
  description: "modification d'un restaurant refusée : restaurant inconnu du serveur",
});
const nameTooLong = defineMessage({
  id: "staff.admin.error.nameTooLong",
  defaultMessage: "Le nom est trop long. Raccourcissez-le.",
  description: "modification d'un restaurant refusée : nom trop long",
});
const descriptionTooLong = defineMessage({
  id: "staff.admin.error.descriptionTooLong",
  defaultMessage: "La description est trop longue. Raccourcissez-la.",
  description: "modification d'un restaurant refusée : description trop longue",
});
const invalidPrices = defineMessage<{ max: string }>({
  id: "staff.admin.error.invalidPrices",
  defaultMessage: "Un des tarifs n'est pas accepté. Indiquez des tarifs entre 0 et {max}.",
  description:
    "modification d'un restaurant refusée : un tarif hors limites ; {max} : « 1 000,00 € »",
});
const unauthenticated = defineMessage({
  id: "staff.admin.error.unauthenticated",
  defaultMessage: "Vous n'êtes plus connecté. Reconnectez-vous, puis recommencez.",
  description: "modification d'administration refusée : la session a expiré",
});
const forbidden = defineMessage({
  id: "staff.admin.error.forbidden",
  defaultMessage: "Votre compte n'est plus admin.",
  description: "modification d'administration refusée : le compte n'a plus le rôle admin",
});
const unexpected = defineMessage({
  id: "staff.admin.error.unexpected",
  defaultMessage:
    "La modification n'a pas pu être enregistrée. Vérifiez votre connexion, puis réessayez.",
  description: "modification d'administration : erreur inattendue ou serveur injoignable",
});

// A code added to the server fails to compile until it has its sentence here.
const MESSAGES: Record<AdminRefusal, MessageDescriptor> = {
  accountNotFound,
  lastAdmin,
  restaurantNotFound,
  nameRequired,
  nameTooLong,
  descriptionTooLong,
  invalidPrices,
  unauthenticated,
  forbidden,
  unexpected,
};

function isRefusal(code: string | null): code is AdminRefusal {
  return code !== null && Object.hasOwn(MESSAGES, code);
}

/** The refusal behind what an admin mutation threw. */
export function adminRefusal(error: unknown): AdminRefusal {
  const code = refusalCode(error);
  return isRefusal(code) ? code : "unexpected";
}

export function adminRefusalMessage(intl: IntlShape, refusal: AdminRefusal): string {
  return intl.formatMessage(MESSAGES[refusal], { max: formatCents(PRICE_MAX) });
}

/** The field of the restaurant form a refusal is about; `null`: the alert of the form. */
export function restaurantRefusalField(refusal: AdminRefusal): "name" | "description" | null {
  if (refusal === "nameRequired" || refusal === "nameTooLong") return "name";
  if (refusal === "descriptionTooLong") return "description";
  return null;
}
