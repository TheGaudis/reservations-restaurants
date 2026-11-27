import type { AccessError } from "@convex/access";
import type { DateFault, OpenServiceError } from "@convex/services";
import { ConvexError } from "convex/values";
import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

import { CUTOFF_MAX_ADVANCE_DAYS } from "@/domain/cutoff";
import {
  CAPACITY_MAX,
  dateFaultsMessage,
  DRAFTS_MAX,
  menuRequired,
  pastDate,
  PRICE_MAX,
  type OpenDayField,
} from "@/features/staff/open-day-rules";
import { formatCents } from "@/intl/amounts";

/**
 * Why a day was not opened or changed: a code of the server, or `unexpected` for anything else (network, a bug).
 * The codes are those of every mutation on a service, so the form that edits a day reads the same table.
 */
export type OpenDayRefusal = OpenServiceError["code"] | AccessError["code"] | "unexpected";

const restaurantNotFound = defineMessage({
  id: "staff.open.error.restaurantNotFound",
  defaultMessage: "Ce restaurant n'existe plus. Choisissez-en un autre.",
  description: "ouverture d'un jour refusée : restaurant inconnu du serveur",
});
const invalidDate = defineMessage({
  id: "staff.open.error.invalidDate",
  defaultMessage: "Cette date n'existe pas. Choisissez un jour dans le calendrier.",
  description: "ouverture d'un jour refusée : date illisible",
});
const noDate = defineMessage({
  id: "staff.open.error.noDate",
  defaultMessage: "Choisissez au moins un jour.",
  description: "création de jours refusée : aucune date envoyée",
});
const tooManyDates = defineMessage<{ max: number }>({
  id: "staff.open.error.tooManyDates",
  defaultMessage: "Choisissez {max, number} jours au plus à la fois.",
  description: "création de jours refusée : trop de dates envoyées en une fois",
});
const datesRefused = defineMessage({
  id: "staff.open.error.datesRefused",
  defaultMessage: "Certains jours ne peuvent pas être créés. Vérifiez les jours choisis.",
  description:
    "création de jours refusée : des dates passées, déjà prises ou illisibles, quand la liste n'en est pas connue",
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
const serviceNotFound = defineMessage({
  id: "staff.edit.error.serviceNotFound",
  defaultMessage: "Ce service n'existe plus.",
  description: "modification d'un service refusée : le service n'existe plus",
});
const serviceCancelled = defineMessage({
  id: "staff.edit.error.serviceCancelled",
  defaultMessage: "Ce service est annulé : il ne peut plus être modifié.",
  description: "modification d'un service refusée : le service a été annulé",
});
const capacityBelowBooked = defineMessage({
  id: "staff.edit.error.capacityBelowBooked",
  defaultMessage:
    "Des couverts ont été réservés entre-temps : indiquez au moins le nombre de couverts réservés.",
  description:
    "modification d'un service refusée : la capacité est passée sous les couverts réservés à l'instant",
});
const invalidPrices = defineMessage<{ max: string }>({
  id: "staff.open.error.invalidPrices",
  defaultMessage: "Un des prix n'est pas accepté. Indiquez des prix entre 0 et {max}.",
  description:
    "ouverture ou modification d'un jour refusée : un prix hors limites ; {max} : « 1 000,00 € »",
});
const pricesLocked = defineMessage({
  id: "staff.edit.error.pricesLocked",
  defaultMessage:
    "Des réservations ont été faites entre-temps : les prix ne peuvent plus changer. Remettez les prix affichés.",
  description:
    "modification d'un service refusée : une réservation est arrivée, les prix sont désormais figés",
});
const wrongMode = defineMessage({
  id: "staff.edit.error.wrongMode",
  defaultMessage: "Ce service n'est pas de ce type. Rechargez la page.",
  description:
    "modification d'un service refusée : le formulaire d'un menu envoyé pour un jour de plats à emporter, ou l'inverse",
});
const modeNotAllowed = defineMessage({
  id: "staff.open.error.modeNotAllowed",
  defaultMessage: "Ce restaurant n'ouvre pas de jour de plats à emporter.",
  description: "ouverture d'un jour refusée : le restaurant ne sert qu'un menu sur place",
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

const notDraft = defineMessage({
  id: "staff.draft.error.notDraft",
  defaultMessage: "Ce jour est déjà publié.",
  description: "publier ou supprimer un brouillon refusé : le jour n'est plus un brouillon",
});
const notPublished = defineMessage({
  id: "staff.draft.error.notPublished",
  defaultMessage: "Ce jour est encore un brouillon.",
  description: "repasser en brouillon ou annuler un service refusé : le jour est déjà un brouillon",
});
const hasBookings = defineMessage({
  id: "staff.draft.error.hasBookings",
  defaultMessage:
    "Des personnes ont réservé ce jour : il ne peut plus redevenir un brouillon ni être supprimé.",
  description:
    "repasser en brouillon ou supprimer un brouillon refusé : une réservation, même annulée, existe sur ce jour",
});
const incomplete = defineMessage({
  id: "staff.draft.error.incomplete",
  defaultMessage: "Il manque encore quelque chose à ce jour : complétez-le avant de le publier.",
  description: "publication d'un brouillon refusée : le menu, les couverts ou les plats manquent",
});

interface Refusal {
  message: MessageDescriptor;
  /** The limit the sentence names. */
  values?: Record<string, number | string>;
  /** Field the sentence goes under; `null`: the alert of the form. */
  field: OpenDayField | null;
}

// A code added to the server fails to compile until it has its sentence here.
const REFUSALS: Record<OpenDayRefusal, Refusal> = {
  restaurantNotFound: { message: restaurantNotFound, field: "restaurant" },
  serviceNotFound: { message: serviceNotFound, field: null },
  serviceCancelled: { message: serviceCancelled, field: null },
  wrongMode: { message: wrongMode, field: null },
  modeNotAllowed: { message: modeNotAllowed, field: "mode" },
  capacityBelowBooked: { message: capacityBelowBooked, field: "capacity" },
  invalidPrices: { message: invalidPrices, values: { max: formatCents(PRICE_MAX) }, field: null },
  pricesLocked: { message: pricesLocked, field: null },
  invalidDate: { message: invalidDate, field: "dates" },
  pastDate: { message: pastDate, field: "dates" },
  noDate: { message: noDate, field: "dates" },
  tooManyDates: { message: tooManyDates, values: { max: DRAFTS_MAX }, field: "dates" },
  datesRefused: { message: datesRefused, field: "dates" },
  menuRequired: { message: menuRequired, field: "menu" },
  textTooLong: { message: textTooLong, field: null },
  invalidCapacity: { message: invalidCapacity, values: { max: CAPACITY_MAX }, field: "capacity" },
  invalidCutoff: {
    message: invalidCutoff,
    values: { days: CUTOFF_MAX_ADVANCE_DAYS },
    field: "cutoffDate",
  },
  notDraft: { message: notDraft, field: null },
  notPublished: { message: notPublished, field: null },
  hasBookings: { message: hasBookings, field: null },
  incomplete: { message: incomplete, field: null },
  unauthenticated: { message: unauthenticated, field: null },
  forbidden: { message: forbidden, field: null },
  unexpected: { message: unexpected, field: null },
};

function isRefusal(code: unknown): code is OpenDayRefusal {
  return typeof code === "string" && Object.hasOwn(REFUSALS, code);
}

/** The refusal behind what a mutation of `services.ts` threw. */
export function openDayRefusal(error: unknown): OpenDayRefusal {
  if (!(error instanceof ConvexError)) return "unexpected";
  const data: unknown = error.data;
  if (typeof data !== "object" || data === null || !("code" in data)) return "unexpected";
  return isRefusal(data.code) ? data.code : "unexpected";
}

/** Why days were not created: the refusal, and for `datesRefused` each date at fault. */
export interface DraftRefusal {
  code: OpenDayRefusal;
  dates: DateFault[];
}

const FAULT_REASONS: readonly string[] = [
  "invalidDate",
  "pastDate",
  "duplicate",
  "alreadyOpen",
] satisfies DateFault["reason"][];

function isDateFault(fault: unknown): fault is DateFault {
  return (
    typeof fault === "object" &&
    fault !== null &&
    "date" in fault &&
    typeof fault.date === "string" &&
    "reason" in fault &&
    typeof fault.reason === "string" &&
    FAULT_REASONS.includes(fault.reason)
  );
}

/** The refusal behind what `services.createDrafts` threw, with the dates at fault when it names them. */
export function draftRefusal(error: unknown): DraftRefusal {
  const code = openDayRefusal(error);
  if (code !== "datesRefused" || !(error instanceof ConvexError)) return { code, dates: [] };
  const data: unknown = error.data;
  const dates =
    typeof data === "object" && data !== null && "dates" in data && Array.isArray(data.dates)
      ? data.dates.filter(isDateFault)
      : [];
  return { code, dates };
}

/** The sentence to show for a refusal of `services.createDrafts`: the dates at fault when it names them. */
export function draftRefusalMessage(intl: IntlShape, refusal: DraftRefusal): string {
  return refusal.dates.length === 0
    ? openDayRefusalMessage(intl, refusal.code)
    : dateFaultsMessage(intl, refusal.dates);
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

const unexpectedEdit = defineMessage({
  id: "staff.edit.error.unexpected",
  defaultMessage:
    "Les modifications n'ont pas pu être enregistrées. Vérifiez votre connexion, puis réessayez.",
  description: "modification d'un service : erreur inattendue ou serveur injoignable",
});

/** The sentence to show for a refusal of a change to a service. */
export function editRefusalMessage(intl: IntlShape, refusal: OpenDayRefusal): string {
  return refusal === "unexpected"
    ? intl.formatMessage(unexpectedEdit)
    : openDayRefusalMessage(intl, refusal);
}
