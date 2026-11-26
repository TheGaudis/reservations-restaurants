import type { api } from "@convex/_generated/api";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { defineMessage, type IntlShape } from "react-intl";

import { bookingProblems, guestsOf, type BookingValues } from "@/features/booking/booking-rules";

// The limits of `staffBookings.add` and `staffBookings.update`, as for a profile.
const NAME_MAX_LENGTH = 80;
const CLASS_MAX_LENGTH = 40;

/** An account the form may attach the booking to, as `staffBookings.searchAccounts` lists it. */
export type Account = FunctionReturnType<typeof api.staffBookings.searchAccounts>[number];

/**
 * Who the form is about: `new`, a booking to add, for an account picked in the form or a typed name; `typed`, a
 * booking without an account, whose name and class staff may correct; `account`, a booking of an account, which
 * reads them from the account.
 */
export type PersonKind = "new" | "typed" | "account";

/** Values of the form staff fill for someone else's booking. */
export interface StaffBookingValues extends BookingValues {
  /** The typed name, which is also what the accounts are searched by. */
  name: string;
  className: string;
  /** The account picked among the results; `null`: the booking is under the typed name. */
  account: Account | null;
}

const nameRequired = defineMessage({
  id: "staff.booking.name.required",
  defaultMessage: "Indiquez le nom de la personne.",
  description: "réservation saisie par l'équipe : nom laissé vide",
});
const tooLong = defineMessage<{ max: number }>({
  id: "staff.booking.tooLong",
  defaultMessage: "{max, number} caractères au plus.",
  description: "réservation saisie par l'équipe : nom ou classe trop long",
});

/** Whether the booking will carry the typed name and class rather than an account. */
export function typesName(kind: PersonKind, values: Pick<StaffBookingValues, "account">): boolean {
  return kind === "typed" || (kind === "new" && values.account === null);
}

/** Who a booking or an order staff write is for: a typed name and class, or a picked account. */
export type PersonValues = Pick<StaffBookingValues, "name" | "className" | "account">;

/** Messages of the typed name and class, when the booking carries them. The backend checks again. */
export function personProblems(
  intl: IntlShape,
  values: PersonValues,
  kind: PersonKind,
): Partial<Record<"name" | "className", string>> {
  const fields: Partial<Record<"name" | "className", string>> = {};
  if (typesName(kind, values)) {
    const name = values.name.trim();
    if (name === "") fields.name = intl.formatMessage(nameRequired);
    else if (name.length > NAME_MAX_LENGTH) {
      fields.name = intl.formatMessage(tooLong, { max: NAME_MAX_LENGTH });
    }
    if (values.className.trim().length > CLASS_MAX_LENGTH) {
      fields.className = intl.formatMessage(tooLong, { max: CLASS_MAX_LENGTH });
    }
  }
  return fields;
}

/**
 * Messages of the form, for its `onDynamic` validator: those of any booking (at most `max` seats), then the typed
 * name and class when the booking carries them. The backend checks again.
 */
export function staffBookingProblems(
  intl: IntlShape,
  values: StaffBookingValues,
  max: number,
  kind: PersonKind,
): { fields: Partial<Record<keyof StaffBookingValues, string>> } | undefined {
  const fields: Partial<Record<keyof StaffBookingValues, string>> = {
    ...bookingProblems(intl, values, max)?.fields,
    ...personProblems(intl, values, kind),
  };
  return Object.keys(fields).length === 0 ? undefined : { fields };
}

type AddArgs = FunctionArgs<typeof api.staffBookings.add>;

/** Who a new booking is for: the picked account, or the trimmed name and class. */
export function personOf(values: PersonValues): AddArgs["for"] {
  return values.account === null
    ? { name: values.name.trim(), className: values.className.trim() }
    : { account: values.account.id };
}

/** What a booking form sends besides the person: the people and the remark. */
export function bookingOf(values: StaffBookingValues): Pick<AddArgs, "guests" | "observation"> {
  return { guests: guestsOf(values), observation: values.observation.trim() };
}
