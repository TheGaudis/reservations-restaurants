import type { AccessError } from "@convex/access";
import type { FollowError } from "@convex/services";
import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

import { refusalCode } from "@/refusal";

/** Why following or unfollowing a day failed: a code of the server, or `unexpected`. */
type FollowRefusal = FollowError["code"] | AccessError["code"] | "unexpected";

const serviceNotFound = defineMessage({
  id: "staff.follow.error.serviceNotFound",
  defaultMessage: "Ce jour n'existe plus.",
  description: "suivi d'un jour refusé : le jour a été supprimé",
});
const accountNotFound = defineMessage({
  id: "staff.follow.error.accountNotFound",
  defaultMessage: "Ce compte n'existe plus.",
  description: "ajout d'un collègue au suivi d'un jour refusé : le compte a disparu",
});
const notStaff = defineMessage({
  id: "staff.follow.error.notStaff",
  defaultMessage: "Ce compte ne fait plus partie de l'équipe.",
  description: "ajout d'un collègue au suivi d'un jour refusé : le compte n'est plus de l'équipe",
});
const unauthenticated = defineMessage({
  id: "staff.follow.error.unauthenticated",
  defaultMessage: "Vous n'êtes plus connecté. Reconnectez-vous, puis recommencez.",
  description: "suivi d'un jour refusé : la session a expiré",
});
const forbidden = defineMessage({
  id: "staff.follow.error.forbidden",
  defaultMessage: "Votre compte ne fait plus partie de l'équipe.",
  description: "suivi d'un jour refusé : le compte n'est plus de l'équipe",
});
const unexpected = defineMessage({
  id: "staff.follow.error.unexpected",
  defaultMessage: "La demande n'a pas abouti. Vérifiez votre connexion, puis réessayez.",
  description: "suivi d'un jour : erreur inattendue ou serveur injoignable",
});

// A code added to the server fails to compile until it has its sentence here.
const MESSAGES: Record<FollowRefusal, MessageDescriptor> = {
  serviceNotFound,
  accountNotFound,
  notStaff,
  unauthenticated,
  forbidden,
  unexpected,
};

function isRefusal(code: string | null): code is FollowRefusal {
  return code !== null && Object.hasOwn(MESSAGES, code);
}

/** The sentence to show for what `services.follow` or `services.unfollow` threw. */
export function followRefusalMessage(intl: IntlShape, error: unknown): string {
  const code = refusalCode(error);
  return intl.formatMessage(MESSAGES[isRefusal(code) ? code : "unexpected"]);
}
