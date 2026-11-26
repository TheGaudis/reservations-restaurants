import { defineMessage, type IntlShape } from "react-intl";

import { CUTOFF_MAX_ADVANCE_DAYS, cutoffInstant, cutoffProblem } from "@/domain/cutoff";
import type { IsoDate } from "@/domain/paris";
import { parsePrice, priceInput, type MenuPrices } from "@/domain/pricing";
import { formatCents } from "@/intl/amounts";

// The limits of `services.openMenu` and `services.updateMenu`: a value the forms let through is one the server
// accepts.
const MENU_MAX_LENGTH = 600;
const SHORT_TEXT_MAX_LENGTH = 200;
export const CAPACITY_MAX = 500;
export const PRICE_MAX = 100_000;

/** The three prices as typed, in euros (« 4,95 »). */
export interface PriceInputs {
  student: string;
  staff: string;
  external: string;
}

/** What a day of either mode holds besides what it sells: its texts and its cutoff. */
export interface DayFieldValues {
  theme: string;
  note: string;
  /** Paris day and time of day (`HH:MM`) after which users can no longer book; the day is `""` until chosen. */
  cutoffDate: IsoDate;
  cutoffTime: string;
}

/** What a service offers, as the forms that open and edit one hold it. */
export interface MenuFieldValues extends DayFieldValues {
  menu: string;
  /** `null`: the field is empty. */
  capacity: number | null;
  prices: PriceInputs;
}

type ServiceMode = "menu" | "items";

/**
 * What the form « Ouvrir un jour » holds. A takeaway day (`items`) takes the texts and the cutoff only; the menu,
 * seats and prices stay in the form, unused, so that switching back keeps them.
 */
export interface OpenDayValues extends MenuFieldValues {
  /** Slug of the restaurant that opens; `null` until the staff choose one. */
  restaurant: string | null;
  /** `""` until the staff choose a day. */
  date: IsoDate;
  mode: ServiceMode;
}

/** A field of either form, the prices by their path. */
export type OpenDayField =
  | Exclude<keyof OpenDayValues, "prices">
  | "prices.student"
  | "prices.staff"
  | "prices.external";

type Problems = Partial<Record<OpenDayField, string | undefined>>;

/** What `services.updateMenu` receives, the service aside. */
export interface MenuInput {
  menu: string;
  theme: string;
  note: string;
  capacity: number;
  closesAt: number;
  prices: MenuPrices;
}

/** What `services.updateItemsDay` receives, the service aside. */
export interface ItemsDayInput {
  theme: string;
  note: string;
  closesAt: number;
}

/** What `services.openMenu` or `services.openItems` receives, by `mode`. */
export type OpenDayInput =
  | ({ mode: "menu"; restaurant: string; date: IsoDate } & MenuInput)
  | ({ mode: "items"; restaurant: string; date: IsoDate } & ItemsDayInput);

const restaurantRequired = defineMessage({
  id: "staff.open.restaurant.required",
  defaultMessage: "Choisissez le restaurant.",
  description: "ouvrir un jour : aucun restaurant choisi",
});
const dateRequired = defineMessage({
  id: "staff.open.date.required",
  defaultMessage: "Choisissez le jour du service.",
  description: "ouvrir un jour : aucune date choisie",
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
const capacityBelowBooked = defineMessage<{ booked: number }>({
  id: "staff.edit.capacity.belowBooked",
  defaultMessage:
    "Indiquez au moins {booked, plural, one {# couvert : il est déjà réservé} other {# couverts : ils sont déjà réservés}}.",
  description: "modifier un service : capacité inférieure aux couverts déjà réservés",
});
const priceInvalid = defineMessage({
  id: "staff.open.price.invalid",
  defaultMessage: "Indiquez un prix en euros (ex. 4,95).",
  description: "ouvrir ou modifier un jour : prix vide ou illisible",
});
const priceTooHigh = defineMessage<{ max: string }>({
  id: "staff.open.price.tooHigh",
  defaultMessage: "Indiquez un prix de {max} au plus.",
  description: "ouvrir ou modifier un jour : prix au-dessus du maximum ; {max} : « 1 000,00 € »",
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

function priceMessage(intl: IntlShape, text: string): string | undefined {
  const cents = parsePrice(text);
  if (cents === null) return intl.formatMessage(priceInvalid);
  if (cents > PRICE_MAX) return intl.formatMessage(priceTooHigh, { max: formatCents(PRICE_MAX) });
  return undefined;
}

/** The prices in cents; `null` while one of them cannot be read. */
function pricesOf(inputs: PriceInputs): MenuPrices | null {
  const student = parsePrice(inputs.student);
  const staff = parsePrice(inputs.staff);
  const external = parsePrice(inputs.external);
  if (student === null || staff === null || external === null) return null;
  return { student, staff, external };
}

/** The prices of a restaurant or a service as the price fields show them. */
export function priceInputs(prices: MenuPrices): PriceInputs {
  return {
    student: priceInput(prices.student),
    staff: priceInput(prices.staff),
    external: priceInput(prices.external),
  };
}

/** Problems of what a service offers on `date` (`""`: not chosen yet, its cutoff is not checked). */
function menuFieldProblems(intl: IntlShape, value: MenuFieldValues, date: IsoDate): Problems {
  const fields: Problems = {};
  if (value.menu.trim() === "") fields.menu = intl.formatMessage(menuRequired);
  else fields.menu = lengthMessage(intl, value.menu, MENU_MAX_LENGTH);
  fields.capacity = capacityMessage(intl, value.capacity);
  fields["prices.student"] = priceMessage(intl, value.prices.student);
  fields["prices.staff"] = priceMessage(intl, value.prices.staff);
  fields["prices.external"] = priceMessage(intl, value.prices.external);
  return { ...fields, ...dayFieldProblems(intl, value, date) };
}

/** Problems of the texts and the cutoff of a day on `date` (`""`: not chosen yet, its cutoff is not checked). */
function dayFieldProblems(intl: IntlShape, value: DayFieldValues, date: IsoDate): Problems {
  const fields: Problems = {};
  fields.theme = lengthMessage(intl, value.theme, SHORT_TEXT_MAX_LENGTH);
  fields.note = lengthMessage(intl, value.note, SHORT_TEXT_MAX_LENGTH);
  if (date === "") return fields;
  const closesAt = cutoffInstant(value.cutoffDate, value.cutoffTime);
  if (closesAt === null) {
    fields.cutoffTime = intl.formatMessage(cutoffTimeInvalid);
  } else {
    const problem = cutoffProblem(date, closesAt);
    if (problem === "afterDay") fields.cutoffDate = intl.formatMessage(cutoffAfterDay);
    if (problem === "tooEarly") {
      fields.cutoffDate = intl.formatMessage(cutoffTooEarly, { days: CUTOFF_MAX_ADVANCE_DAYS });
    }
  }
  return fields;
}

function orNothing(fields: Problems): Problems | undefined {
  return Object.values(fields).every((message) => message === undefined) ? undefined : fields;
}

interface OpenDayContext {
  /** Today in Paris. */
  today: IsoDate;
  /** Whether a restaurant already has a service on a day, cancelled ones included. */
  isOpen: (restaurant: string, iso: IsoDate) => boolean;
}

/** The message of each field the server would refuse, or `undefined` when the day can be sent. */
export function openDayProblems(
  intl: IntlShape,
  value: OpenDayValues,
  { today, isOpen }: OpenDayContext,
): Problems | undefined {
  const fields: Problems = {};
  if (value.restaurant === null) fields.restaurant = intl.formatMessage(restaurantRequired);
  if (value.date === "") fields.date = intl.formatMessage(dateRequired);
  else if (value.date < today) fields.date = intl.formatMessage(pastDate);
  else if (value.restaurant !== null && isOpen(value.restaurant, value.date)) {
    fields.date = intl.formatMessage(alreadyOpen);
  }
  const offer =
    value.mode === "menu"
      ? menuFieldProblems(intl, value, value.date)
      : dayFieldProblems(intl, value, value.date);
  return orNothing({ ...fields, ...offer });
}

/** The message of each field the server would refuse for a takeaway day on `date`, or `undefined`. */
export function itemsDayProblems(
  intl: IntlShape,
  value: DayFieldValues,
  date: IsoDate,
): Problems | undefined {
  return orNothing(dayFieldProblems(intl, value, date));
}

/** The texts and the cutoff of a takeaway day; `null` while the cutoff cannot be read. */
export function itemsDayInput(value: DayFieldValues): ItemsDayInput | null {
  const closesAt =
    value.cutoffDate === "" ? null : cutoffInstant(value.cutoffDate, value.cutoffTime);
  if (closesAt === null) return null;
  return { theme: value.theme.trim(), note: value.note.trim(), closesAt };
}

/**
 * The message of each field the server would refuse for a service on `date` whose active bookings hold `booked`
 * seats, or `undefined` when the change can be sent.
 */
export function editServiceProblems(
  intl: IntlShape,
  value: MenuFieldValues,
  { date, booked }: { date: IsoDate; booked: number },
): Problems | undefined {
  const fields = menuFieldProblems(intl, value, date);
  if (fields.capacity === undefined && value.capacity !== null && value.capacity < booked) {
    fields.capacity = intl.formatMessage(capacityBelowBooked, { booked });
  }
  return orNothing(fields);
}

/** What a service offers, texts trimmed and the cutoff as an instant; `null` while a field cannot be read. */
export function menuInput(value: MenuFieldValues): MenuInput | null {
  const closesAt =
    value.cutoffDate === "" ? null : cutoffInstant(value.cutoffDate, value.cutoffTime);
  const prices = pricesOf(value.prices);
  if (value.capacity === null || closesAt === null || prices === null) return null;
  return {
    menu: value.menu.trim(),
    theme: value.theme.trim(),
    note: value.note.trim(),
    capacity: value.capacity,
    closesAt,
    prices,
  };
}

/** The day to send; `null` while a field cannot be read. */
export function openDayInput(value: OpenDayValues): OpenDayInput | null {
  if (value.restaurant === null || value.date === "") return null;
  const day = { restaurant: value.restaurant, date: value.date };
  if (value.mode === "items") {
    const texts = itemsDayInput(value);
    return texts === null ? null : { mode: "items", ...day, ...texts };
  }
  const menu = menuInput(value);
  return menu === null ? null : { mode: "menu", ...day, ...menu };
}
