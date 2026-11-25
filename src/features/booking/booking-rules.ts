import { defineMessage, type IntlShape } from "react-intl";

import { seatCount, type Guests } from "@/domain/pricing";

/** Longest observation the backend accepts. */
export const OBSERVATION_MAX_LENGTH = 300;

/** Nobody: a booking whose counters hold every person. */
export const NOBODY: Guests = { students: 0, staff: 0, externals: 0 };

/** Values of the booking form. An emptied counter holds `null` and counts as 0. */
export interface BookingValues {
  students: number | null;
  staff: number | null;
  externals: number | null;
  observation: string;
}

const atLeastOnePerson = defineMessage({
  id: "booking.form.seats.required",
  defaultMessage: "Indiquez au moins une personne.",
  description: "formulaire de réservation : aucun couvert saisi",
});
const maxSeats = defineMessage<{ count: number }>({
  id: "booking.form.seats.max",
  defaultMessage:
    "{count, plural, one {# couvert} other {# couverts}} au maximum (places restantes ce jour-là).",
  description: "formulaire de réservation : plus de couverts que de places restantes",
});
const observationTooLong = defineMessage<{ max: number }>({
  id: "booking.form.observation.tooLong",
  defaultMessage: "{max, number} caractères au plus.",
  description: "formulaire de réservation : observation trop longue",
});

/** The people of the counters, plus `base`: the account's own seat, which no counter holds. */
export function guestsOf(values: BookingValues, base: Guests = NOBODY): Guests {
  return {
    students: base.students + (values.students ?? 0),
    staff: base.staff + (values.staff ?? 0),
    externals: base.externals + (values.externals ?? 0),
  };
}

/**
 * Messages of the booking form, for its `onDynamic` validator. The three counters share one message, shown once
 * under their row: no seat at all, or more than `max`, the seats this booking may hold, `base` included. The
 * backend checks again.
 */
export function bookingProblems(
  intl: IntlShape,
  values: BookingValues,
  max: number,
  base: Guests = NOBODY,
): { fields: Partial<Record<keyof BookingValues, string>> } | undefined {
  const fields: Partial<Record<keyof BookingValues, string>> = {};
  const seats = seatCount(guestsOf(values, base));
  const row =
    seats <= 0
      ? intl.formatMessage(atLeastOnePerson)
      : seats > max
        ? intl.formatMessage(maxSeats, { count: max })
        : undefined;
  if (row !== undefined) {
    fields.students = row;
    fields.staff = row;
    fields.externals = row;
  }
  if (values.observation.trim().length > OBSERVATION_MAX_LENGTH) {
    fields.observation = intl.formatMessage(observationTooLong, { max: OBSERVATION_MAX_LENGTH });
  }
  return Object.keys(fields).length === 0 ? undefined : { fields };
}
