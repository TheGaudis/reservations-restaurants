import { defineMessage, type IntlShape } from "react-intl";

import { CUTOFF_MAX_ADVANCE_DAYS, cutoffInstant, cutoffProblem } from "@/domain/cutoff";
import { addDays } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";

// The limits of `services.openMenu`: a value the form lets through is one the server accepts.
const MENU_MAX_LENGTH = 600;
const SHORT_TEXT_MAX_LENGTH = 200;
export const CAPACITY_MAX = 500;

/** What the form « Ouvrir un jour » holds for a day in `menu` mode. */
export interface OpenDayValues {
  /** Slug of the restaurant that opens; `null` until the staff choose one. */
  restaurant: string | null;
  date: IsoDate;
  menu: string;
  theme: string;
  note: string;
  /** `null`: the field is empty. */
  capacity: number | null;
  /** Paris day and time of day (`HH:MM`) after which users can no longer book. */
  cutoffDate: IsoDate;
  cutoffTime: string;
}

export type OpenDayField = keyof OpenDayValues;

/** What `services.openMenu` receives, the restaurant aside. */
export interface OpenDayInput {
  restaurant: string;
  date: IsoDate;
  menu: string;
  theme: string;
  note: string;
  capacity: number;
  closesAt: number;
}

const restaurantRequired = defineMessage({
  id: "staff.open.restaurant.required",
  defaultMessage: "Choisissez le restaurant.",
  description: "ouvrir un jour : aucun restaurant choisi",
});
export const pastDate = defineMessage({
  id: "staff.open.date.past",
  defaultMessage: "Choisissez la date d'aujourd'hui ou une date ultérieure.",
  description: "ouvrir un jour : date passée",
});
export const alreadyOpen = defineMessage({
  id: "staff.open.date.alreadyOpen",
  defaultMessage: "Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour.",
  description: "ouvrir un jour : le restaurant a déjà un service, ouvert ou annulé, à cette date",
});
export const menuRequired = defineMessage({
  id: "staff.open.menu.required",
  defaultMessage: "Indiquez le menu du jour.",
  description: "ouvrir un jour : menu laissé vide",
});
const tooLong = defineMessage<{ max: number }>({
  id: "staff.open.tooLong",
  defaultMessage: "{max, number} caractères au plus.",
  description: "ouvrir un jour : menu, thème ou note trop long",
});
const capacityRequired = defineMessage({
  id: "staff.open.capacity.required",
  defaultMessage: "Indiquez un nombre de couverts supérieur à 0.",
  description: "ouvrir un jour : capacité vide ou nulle",
});
const capacityTooHigh = defineMessage<{ max: number }>({
  id: "staff.open.capacity.tooHigh",
  defaultMessage: "Indiquez {max, number} couverts au plus.",
  description: "ouvrir un jour : capacité au-dessus du maximum",
});
const cutoffTimeInvalid = defineMessage({
  id: "staff.open.cutoffTime.invalid",
  defaultMessage: "Indiquez une heure (ex. 10:00).",
  description: "ouvrir un jour : heure de fin des réservations vide ou illisible",
});
const cutoffAfterDay = defineMessage({
  id: "staff.open.cutoffDate.afterDay",
  defaultMessage: "Choisissez le jour du service ou un jour qui le précède.",
  description: "ouvrir un jour : fin des réservations placée après le jour du service",
});
const cutoffTooEarly = defineMessage<{ days: number }>({
  id: "staff.open.cutoffDate.tooEarly",
  defaultMessage: "Choisissez un jour à {days, number} jours au plus du service.",
  description:
    "ouvrir un jour : fin des réservations placée trop longtemps avant le jour du service",
});

interface OpenDayContext {
  /** Today in Paris. */
  today: IsoDate;
  /** Whether a restaurant already has a service on a day, cancelled ones included. */
  isOpen: (restaurant: string, iso: IsoDate) => boolean;
}

function capacityMessage(intl: IntlShape, capacity: number | null): string | undefined {
  if (capacity === null || !Number.isInteger(capacity) || capacity < 1) {
    return intl.formatMessage(capacityRequired);
  }
  if (capacity > CAPACITY_MAX) return intl.formatMessage(capacityTooHigh, { max: CAPACITY_MAX });
  return undefined;
}

function lengthMessage(intl: IntlShape, text: string, max: number): string | undefined {
  return text.trim().length > max ? intl.formatMessage(tooLong, { max }) : undefined;
}

/** The message of each field the server would refuse, or `undefined` when the day can be sent. */
export function openDayProblems(
  intl: IntlShape,
  value: OpenDayValues,
  { today, isOpen }: OpenDayContext,
): Partial<Record<OpenDayField, string | undefined>> | undefined {
  const fields: Partial<Record<OpenDayField, string | undefined>> = {};
  if (value.restaurant === null) fields.restaurant = intl.formatMessage(restaurantRequired);
  if (value.date < today) fields.date = intl.formatMessage(pastDate);
  else if (value.restaurant !== null && isOpen(value.restaurant, value.date)) {
    fields.date = intl.formatMessage(alreadyOpen);
  }

  if (value.menu.trim() === "") fields.menu = intl.formatMessage(menuRequired);
  else fields.menu = lengthMessage(intl, value.menu, MENU_MAX_LENGTH);
  fields.theme = lengthMessage(intl, value.theme, SHORT_TEXT_MAX_LENGTH);
  fields.note = lengthMessage(intl, value.note, SHORT_TEXT_MAX_LENGTH);
  fields.capacity = capacityMessage(intl, value.capacity);

  const closesAt = cutoffInstant(value.cutoffDate, value.cutoffTime);
  if (closesAt === null) {
    fields.cutoffTime = intl.formatMessage(cutoffTimeInvalid);
  } else {
    const problem = cutoffProblem(value.date, closesAt);
    if (problem === "afterDay") fields.cutoffDate = intl.formatMessage(cutoffAfterDay);
    if (problem === "tooEarly") {
      fields.cutoffDate = intl.formatMessage(cutoffTooEarly, { days: CUTOFF_MAX_ADVANCE_DAYS });
    }
  }
  return Object.values(fields).every((message) => message === undefined) ? undefined : fields;
}

/** The day to send, texts trimmed and the cutoff as an instant; `null` while a field cannot be read. */
export function openDayInput(value: OpenDayValues): OpenDayInput | null {
  const closesAt = cutoffInstant(value.cutoffDate, value.cutoffTime);
  if (value.restaurant === null || value.capacity === null || closesAt === null) return null;
  return {
    restaurant: value.restaurant,
    date: value.date,
    menu: value.menu.trim(),
    theme: value.theme.trim(),
    note: value.note.trim(),
    capacity: value.capacity,
    closesAt,
  };
}

/** A restaurant opens at most once a day, and a year of days is what the server lists. */
const SEARCH_DAYS = 366;

/** First day from `today` on which the restaurant has no service yet: the day the form offers first. */
export function firstFreeDay(today: IsoDate, isOpen: (iso: IsoDate) => boolean): IsoDate {
  for (let offset = 0; offset < SEARCH_DAYS; offset += 1) {
    const day = addDays(today, offset);
    if (!isOpen(day)) return day;
  }
  return today;
}
