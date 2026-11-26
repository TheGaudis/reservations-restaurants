import type { BookingError } from "@convex/bookings";
import type { StaffBookingError } from "@convex/staffBookings";
import { ConvexError } from "convex/values";
import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

import { bookingErrorField, bookingErrorMessage } from "@/features/booking/booking-errors";
import type { StaffBookingValues } from "@/features/staff/staff-booking-rules";

/** The codes only a booking written by staff for someone else throws. */
type PersonCode = Exclude<StaffBookingError["code"], BookingError["code"]>;

const nameRequired = defineMessage({
  id: "staff.booking.error.nameRequired",
  defaultMessage: "Indiquez le nom de la personne.",
  description: "réservation saisie par l'équipe refusée : nom vide",
});
const nameTooLong = defineMessage({
  id: "staff.booking.error.nameTooLong",
  defaultMessage: "Ce nom est trop long.",
  description: "réservation saisie par l'équipe refusée : nom au-delà de la longueur acceptée",
});
const classTooLong = defineMessage({
  id: "staff.booking.error.classTooLong",
  defaultMessage: "Cette classe est trop longue.",
  description: "réservation saisie par l'équipe refusée : classe au-delà de la longueur acceptée",
});
const accountNotFound = defineMessage({
  id: "staff.booking.error.accountNotFound",
  defaultMessage: "Ce compte n'existe plus. Choisissez-en un autre ou saisissez le nom.",
  description: "réservation saisie par l'équipe refusée : le compte choisi a disparu",
});
const accountAlreadyBooked = defineMessage({
  id: "staff.booking.error.accountAlreadyBooked",
  defaultMessage:
    "Ce compte a déjà une réservation pour ce service : modifiez-la dans la liste du jour.",
  description: "réservation saisie par l'équipe refusée : le compte choisi a déjà réservé",
});
const identityFromAccount = defineMessage({
  id: "staff.booking.error.identityFromAccount",
  defaultMessage: "Le nom de cette réservation vient du compte de la personne.",
  description:
    "modification par l'équipe refusée : nom saisi pour une réservation liée à un compte",
});

// A code added to `StaffBookingError` fails the type check until it has its sentence here.
const MESSAGES: Record<PersonCode, MessageDescriptor> = {
  nameRequired,
  nameTooLong,
  classTooLong,
  accountNotFound,
  accountAlreadyBooked,
  identityFromAccount,
};

const PERSON_FIELDS: Record<PersonCode, StaffBookingRefusal["field"]> = {
  nameRequired: "name",
  nameTooLong: "name",
  classTooLong: "className",
  accountNotFound: null,
  accountAlreadyBooked: null,
  identityFromAccount: null,
};

function isPersonCode(code: unknown): code is PersonCode {
  return typeof code === "string" && Object.hasOwn(MESSAGES, code);
}

function personCodeOf(error: unknown): PersonCode | null {
  if (!(error instanceof ConvexError)) return null;
  const data: unknown = error.data;
  if (typeof data !== "object" || data === null || !("code" in data)) return null;
  return isPersonCode(data.code) ? data.code : null;
}

/** A refusal of a staff booking mutation: the sentence, and the field it goes under (`null`: above the button). */
export interface StaffBookingRefusal {
  message: string;
  field: keyof StaffBookingValues | "guests" | null;
}

/** What to show for whatever `staffBookings.add`, `update` or `cancel` threw. */
export function staffBookingRefusal(intl: IntlShape, error: unknown): StaffBookingRefusal {
  const code = personCodeOf(error);
  if (code === null) {
    return { message: bookingErrorMessage(intl, error), field: bookingErrorField(error) };
  }
  return { message: intl.formatMessage(MESSAGES[code]), field: PERSON_FIELDS[code] };
}

/**
 * The refusal about the person of a booking or an order staff write (`nameRequired`, `accountAlreadyBooked`…), with
 * the field it goes under; `null` for any other refusal.
 */
export function staffPersonRefusal(
  intl: IntlShape,
  error: unknown,
): { message: string; field: "name" | "className" | null } | null {
  const code = personCodeOf(error);
  if (code === null) return null;
  const field = PERSON_FIELDS[code];
  return {
    message: intl.formatMessage(MESSAGES[code]),
    field: field === "name" || field === "className" ? field : null,
  };
}
