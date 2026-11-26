import type { AccessError } from "@convex/access";
import type { AdminError } from "@convex/admin";
import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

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
  return intl.formatMessage(MESSAGES[refusal]);
}
