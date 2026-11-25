import type { AccessError } from "@convex/access";
import type { OpenServiceError } from "@convex/services";
import { ConvexError } from "convex/values";
import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

import { CUTOFF_MAX_ADVANCE_DAYS } from "@/domain/cutoff";
import {
  alreadyOpen,
  CAPACITY_MAX,
  menuRequired,
  pastDate,
  type OpenDayField,
} from "@/features/staff/open-day-rules";

/**
 * Why a day was not opened or changed: a code of the server, or `unexpected` for anything else (network, a bug).
 * The codes are those of every mutation on a service, so the form that edits a day reads the same table.
 */
export type OpenDayRefusal = OpenServiceError["code"] | AccessError["code"] | "unexpected";

const restaurantNotFound = defineMessage({
  id: "staff.open.error.restaurantNotFound",
  defaultMessage: "Ce restaurant n'existe plus. Revenez au tableau de bord.",
  description: "ouverture d'un jour refusée : restaurant inconnu du serveur",
});
const modeNotAllowed = defineMessage({
  id: "staff.open.error.modeNotAllowed",
  defaultMessage: "Ce restaurant ne propose pas de menu servi sur place.",
  description: "ouverture d'un jour refusée : le restaurant n'ouvre pas en mode menu",
});
const invalidDate = defineMessage({
  id: "staff.open.error.invalidDate",
  defaultMessage: "Cette date n'existe pas. Choisissez un jour dans le calendrier.",
  description: "ouverture d'un jour refusée : date illisible",
});
const textTooLong = defineMessage({
  id: "staff.open.error.textTooLong",
  defaultMessage: "Le menu, le thème ou la note est trop long. Raccourcissez le texte.",
  description: "ouverture d'un jour refusée : un des textes dépasse la longueur admise",
});
const invalidCapacity = defineMessage<{ max: number }>({
  id: "staff.open.error.invalidCapacity",
  defaultMessage: "Indiquez un nombre de couverts entre 1 et {max, number}.",
  description: "ouverture d'un jour refusée : capacité hors limites",
});
const invalidCutoff = defineMessage<{ days: number }>({
  id: "staff.open.error.invalidCutoff",
  defaultMessage:
    "Cette fin des réservations n'est pas acceptée. Choisissez le jour du service ou l'un des {days, number} jours qui le précèdent.",
  description: "ouverture d'un jour refusée : fin des réservations hors limites",
});
const unauthenticated = defineMessage({
  id: "staff.open.error.unauthenticated",
  defaultMessage: "Vous n'êtes plus connecté. Reconnectez-vous, puis recommencez.",
  description: "ouverture d'un jour refusée : la session a expiré",
});
const forbidden = defineMessage({
  id: "staff.open.error.forbidden",
  defaultMessage: "Votre compte n'a plus le droit d'ouvrir un jour.",
  description: "ouverture d'un jour refusée : le compte n'est plus de l'équipe",
});
const unexpected = defineMessage({
  id: "staff.open.error.unexpected",
  defaultMessage: "Le jour n'a pas pu être ouvert. Vérifiez votre connexion, puis réessayez.",
  description: "ouverture d'un jour : erreur inattendue ou serveur injoignable",
});

interface Refusal {
  message: MessageDescriptor;
  /** The limit the sentence names. */
  values?: Record<string, number>;
  /** Field the sentence goes under; `null`: the alert of the form. */
  field: OpenDayField | null;
}

// A code added to the server fails to compile until it has its sentence here.
const REFUSALS: Record<OpenDayRefusal, Refusal> = {
  restaurantNotFound: { message: restaurantNotFound, field: null },
  modeNotAllowed: { message: modeNotAllowed, field: null },
  invalidDate: { message: invalidDate, field: "date" },
  pastDate: { message: pastDate, field: "date" },
  alreadyOpen: { message: alreadyOpen, field: "date" },
  menuRequired: { message: menuRequired, field: "menu" },
  textTooLong: { message: textTooLong, field: null },
  invalidCapacity: { message: invalidCapacity, values: { max: CAPACITY_MAX }, field: "capacity" },
  invalidCutoff: {
    message: invalidCutoff,
    values: { days: CUTOFF_MAX_ADVANCE_DAYS },
    field: "cutoffDate",
  },
  unauthenticated: { message: unauthenticated, field: null },
  forbidden: { message: forbidden, field: null },
  unexpected: { message: unexpected, field: null },
};

function isRefusal(code: unknown): code is OpenDayRefusal {
  return typeof code === "string" && Object.hasOwn(REFUSALS, code);
}

/** The refusal behind what `services.openMenu` threw. */
export function openDayRefusal(error: unknown): OpenDayRefusal {
  if (!(error instanceof ConvexError)) return "unexpected";
  const data: unknown = error.data;
  if (typeof data !== "object" || data === null || !("code" in data)) return "unexpected";
  return isRefusal(data.code) ? data.code : "unexpected";
}

/** The sentence to show for a refusal. */
export function openDayRefusalMessage(intl: IntlShape, refusal: OpenDayRefusal): string {
  const { message, values } = REFUSALS[refusal];
  return intl.formatMessage(message, values);
}

/** The field of the form a refusal is about, when it is about one. */
export function openDayRefusalField(refusal: OpenDayRefusal): OpenDayField | null {
  return REFUSALS[refusal].field;
}
