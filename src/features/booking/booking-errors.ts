import type { BookingError } from "@convex/bookings";
import { ConvexError } from "convex/values";
import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

type Code = BookingError["code"];

const full = defineMessage<{ remaining: number }>({
  id: "booking.error.full",
  defaultMessage:
    "{remaining, plural, =0 {Il ne reste plus de couvert ce jour-là.} one {Il ne reste que # couvert ce jour-là.} other {Il ne reste que # couverts ce jour-là.}}",
  description:
    "réservation refusée : plus assez de couverts libres ; {remaining} : ceux qui restent",
});
const serviceNotFound = defineMessage({
  id: "booking.error.serviceNotFound",
  defaultMessage: "Ce service n'existe plus.",
  description: "réservation refusée : le service a disparu",
});
const bookingNotFound = defineMessage({
  id: "booking.error.bookingNotFound",
  defaultMessage: "Cette réservation n'existe plus : elle a peut-être déjà été annulée.",
  description:
    "modification ou annulation refusée : le compte n'a plus de réservation sur ce service",
});
const serviceCancelled = defineMessage({
  id: "booking.error.serviceCancelled",
  defaultMessage: "Ce service vient d'être annulé.",
  description: "réservation refusée : le service a été annulé par l'équipe",
});
const notAMenuService = defineMessage({
  id: "booking.error.notAMenuService",
  defaultMessage: "Ce service ne se réserve pas par nombre de couverts.",
  description: "réservation refusée : le service propose des plats à emporter, pas un menu",
});
const tooLate = defineMessage({
  id: "booking.error.tooLate",
  defaultMessage:
    "Les réservations en ligne sont closes pour ce jour. Adressez-vous à l'équipe du restaurant.",
  description: "réservation, modification ou annulation refusée : l'heure limite est passée",
});
const alreadyBooked = defineMessage({
  id: "booking.error.alreadyBooked",
  defaultMessage: "Vous avez déjà une réservation pour ce service : modifiez-la.",
  description: "réservation refusée : le compte a déjà une réservation active sur ce service",
});
const profileIncomplete = defineMessage({
  id: "booking.error.profileIncomplete",
  defaultMessage: "Indiquez vos nom et prénom dans votre compte avant de réserver.",
  description: "réservation refusée : le profil du compte n'a pas de nom",
});
const invalidGuests = defineMessage({
  id: "booking.error.invalidGuests",
  defaultMessage: "Indiquez au moins une personne.",
  description: "réservation refusée : aucun couvert, ou un nombre qui n'est pas entier",
});
const observationTooLong = defineMessage({
  id: "booking.error.observationTooLong",
  defaultMessage: "L'observation est trop longue.",
  description: "réservation refusée : observation au-delà de la longueur acceptée",
});
const unauthenticated = defineMessage({
  id: "booking.error.unauthenticated",
  defaultMessage: "Votre session a expiré. Reconnectez-vous, puis réessayez.",
  description: "réservation refusée : plus personne n'est connecté",
});
const unexpected = defineMessage({
  id: "booking.error.unexpected",
  defaultMessage: "La demande n'a pas abouti. Vérifiez votre connexion, puis réessayez.",
  description: "réservation, modification ou annulation en échec pour une raison inattendue",
});

// A code added to `BookingError` fails the type check until it has its sentence here.
const MESSAGES: Record<Exclude<Code, "full">, MessageDescriptor> = {
  serviceNotFound,
  bookingNotFound,
  serviceCancelled,
  notAMenuService,
  tooLate,
  alreadyBooked,
  profileIncomplete,
  invalidGuests,
  observationTooLong,
};

function isCode(code: unknown): code is Exclude<Code, "full"> {
  return typeof code === "string" && Object.hasOwn(MESSAGES, code);
}

/** The refusal a booking mutation threw, or `null` for anything else (network, session, a bug). */
function bookingErrorOf(error: unknown): BookingError | null {
  if (!(error instanceof ConvexError)) return null;
  const data: unknown = error.data;
  if (typeof data !== "object" || data === null || !("code" in data)) return null;
  if (data.code === "full") {
    const remaining =
      "remaining" in data && typeof data.remaining === "number" ? data.remaining : 0;
    return { code: "full", remaining };
  }
  return isCode(data.code) ? { code: data.code } : null;
}

function isUnauthenticated(error: unknown): boolean {
  if (!(error instanceof ConvexError)) return false;
  const data: unknown = error.data;
  return (
    typeof data === "object" && data !== null && "code" in data && data.code === "unauthenticated"
  );
}

/** The sentence to show for whatever a booking mutation threw. */
export function bookingErrorMessage(intl: IntlShape, error: unknown): string {
  const refusal = bookingErrorOf(error);
  if (refusal === null) {
    return intl.formatMessage(isUnauthenticated(error) ? unauthenticated : unexpected);
  }
  if (refusal.code === "full") return intl.formatMessage(full, { remaining: refusal.remaining });
  return intl.formatMessage(MESSAGES[refusal.code]);
}

/** The part of the booking form a refusal is about, when it is about one. */
export function bookingErrorField(error: unknown): "guests" | "observation" | null {
  const code = bookingErrorOf(error)?.code;
  if (code === "full" || code === "invalidGuests") return "guests";
  return code === "observationTooLong" ? "observation" : null;
}
