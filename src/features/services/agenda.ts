// What the agenda of the home page shows where: dates grouped by week, the names of days and weeks, what a service
// offers whoever looks at it, the price, the seats and portions worth saying, and the cutoff. Without React.
import { capacityClass, remaining } from "@/domain/capacity";
import { addDays, mondayOf } from "@/domain/dates";
import { portionsState } from "@/domain/items";
import { parisDate, type IsoDate } from "@/domain/paris";
import { portionCount } from "@/domain/pricing";
import type { MyBooking } from "@/features/booking/bookings-query";
import type { BookingState } from "@/features/services/service-state";
import type { PublicItem, Service } from "@/features/services/services-query";
import type { Tier } from "@/features/session/me";

/**
 * What a service offers whoever looks at it: `book` and `order` are the actions; `booked` and `ordered` the account's
 * own; the rest are why there is nothing to do (`soon`: a takeaway day whose items are not announced yet).
 */
export type Offer =
  | "book"
  | "order"
  | "booked"
  | "ordered"
  | "closed"
  | "full"
  | "soldOut"
  | "soon";

export function offerOf(
  service: Pick<Service, "detail">,
  state: BookingState,
  booked: boolean,
): Offer {
  const { detail } = service;
  if (booked) return detail.mode === "menu" ? "booked" : "ordered";
  if (state === "open") return detail.mode === "menu" ? "book" : "order";
  if (state === "closed") return "closed";
  if (detail.mode === "menu") return "full";
  return detail.items.length === 0 ? "soon" : "soldOut";
}

/** Nothing to do and nothing of one's own: drawn as one quiet line. */
export function isQuiet(offer: Offer): boolean {
  return offer === "closed" || offer === "full" || offer === "soldOut" || offer === "soon";
}

/** One can book or order it now. */
function isActionable(offer: Offer): boolean {
  return offer === "book" || offer === "order";
}

/** A service as the agenda draws it: its restaurant's name, what it offers, and the account's booking on it. */
export interface AgendaEntry {
  service: Service;
  restaurantName: string;
  offer: Offer;
  booking: MyBooking | undefined;
}

/** One date and its services, at most one per restaurant, in the order of the restaurants. */
export interface AgendaDate {
  date: IsoDate;
  entries: AgendaEntry[];
}

/** `entries` (in date order) grouped by date, each date's entries in the order of `restaurants` (slugs). */
export function byDate(
  entries: readonly AgendaEntry[],
  restaurants: readonly string[],
): AgendaDate[] {
  const rank = (entry: AgendaEntry) => {
    const index = restaurants.indexOf(entry.service.restaurant);
    return index === -1 ? restaurants.length : index;
  };
  const dates: AgendaDate[] = [];
  for (const entry of entries) {
    const last = dates.at(-1);
    if (last?.date === entry.service.date) last.entries.push(entry);
    else dates.push({ date: entry.service.date, entries: [entry] });
  }
  return dates.map((date) => ({
    date: date.date,
    entries: date.entries.toSorted((a, b) => rank(a) - rank(b)),
  }));
}

/** A date where every service is quiet: its heading is quiet too. */
export function isQuietDate(date: AgendaDate): boolean {
  return date.entries.every((entry) => isQuiet(entry.offer));
}

/** How a date is named: « Aujourd'hui », « Demain », or by itself. */
export type DayName = "today" | "tomorrow" | "date";

export function dayName(date: IsoDate, today: IsoDate): DayName {
  if (date === today) return "today";
  if (date === addDays(today, 1)) return "tomorrow";
  return "date";
}

/** Whether a date is written with its year: only from the same day next year on, past the coming twelve months. */
export function needsYear(date: IsoDate, today: IsoDate): boolean {
  const sameDayNextYear = `${String(Number(today.slice(0, 4)) + 1)}${today.slice(4)}`;
  return date >= sameDayNextYear;
}

/** How a week is named: « Cette semaine », « Semaine prochaine », or by its Monday. */
export type WeekName = "thisWeek" | "nextWeek" | "later";

export function weekName(date: IsoDate, today: IsoDate): WeekName {
  const monday = mondayOf(today);
  if (mondayOf(date) === monday) return "thisWeek";
  if (mondayOf(date) === addDays(monday, 7)) return "nextWeek";
  return "later";
}

export interface AgendaWeek {
  monday: IsoDate;
  name: WeekName;
  dates: AgendaDate[];
}

/** Dates grouped by week, Monday to Sunday. A week without a date is not listed. */
export function byWeek(dates: readonly AgendaDate[], today: IsoDate): AgendaWeek[] {
  const weeks: AgendaWeek[] = [];
  for (const date of dates) {
    const monday = mondayOf(date.date);
    const last = weeks.at(-1);
    if (last?.monday === monday) last.dates.push(date);
    else weeks.push({ monday, name: weekName(date.date, today), dates: [date] });
  }
  return weeks;
}

/**
 * The prices a row shows: on a menu day, the account's own (`tier`) or, for whoever has none, all three; on a
 * takeaway day none, each item says its own.
 */
export type PriceShown =
  | { kind: "tier"; cents: number }
  | { kind: "tiers"; student: number; staff: number; external: number }
  | null;

export function priceShown(service: Pick<Service, "detail">, tier: Tier | null): PriceShown {
  const { detail } = service;
  if (detail.mode !== "menu") return null;
  if (tier !== null) return { kind: "tier", cents: detail.prices[tier] };
  return { kind: "tiers", ...detail.prices };
}

/** Seats left on a menu day, always said, stressed when fewer than half remain; `null` on a takeaway day. */
export function seatsShown(
  service: Pick<Service, "detail">,
): { left: number; few: boolean } | null {
  const { detail } = service;
  if (detail.mode !== "menu") return null;
  return {
    left: remaining(detail.capacity, detail.seatsBooked),
    few: capacityClass(detail.capacity, detail.seatsBooked) !== "available",
  };
}

/** Items a row lists one per line; beyond, one line counts the rest rather than hiding a single item behind it. */
const ITEMS_SHOWN = 5;

/** The items of a takeaway day a row lists, in their order, and how many more its page has. */
export function itemsShown<T>(items: readonly T[]): { shown: T[]; more: number } {
  if (items.length <= ITEMS_SHOWN) return { shown: [...items], more: 0 };
  return { shown: items.slice(0, ITEMS_SHOWN - 1), more: items.length - ITEMS_SHOWN + 1 };
}

/** What a row says of the stock of an item beside its name: nothing while plenty is left. */
export type ItemStock = { kind: "few"; left: number } | { kind: "soldOut" } | null;

export function itemStock(item: Pick<PublicItem, "left">): ItemStock {
  const state = portionsState(item.left);
  if (state === "full") return { kind: "soldOut" };
  return state === "almostFull" ? { kind: "few", left: item.left } : null;
}

/** When the cutoff falls, relative to the day of the service: the heading already says that day. */
export type CutoffWhen = "sameDay" | "dayBefore" | "other";

export function cutoffWhen(date: IsoDate, closesAt: number): CutoffWhen {
  const day = parisDate(closesAt);
  if (day === date) return "sameDay";
  if (day === addDays(date, -1)) return "dayBefore";
  return "other";
}

/** A row states its cutoff while it matters: when one can still book or order. */
export function showsCutoff(offer: Offer): boolean {
  return isActionable(offer);
}

/** What the account holds on a service, for its mark: seats of a booking, portions of an order. */
export function ownCount(booking: MyBooking): number {
  return booking.detail.mode === "menu" ? booking.detail.seats : portionCount(booking.detail.lines);
}

/** The weeks shown in full, from the week of the first service one can book. */
const NEAR_WEEKS = 3;
/** Services one can book that the part shown in full holds at least, when there are as many. */
const NEAR_MIN = 3;
/** What is left of the month of the last date shown in full is shown too when it holds this many services or fewer. */
const MONTH_TAIL_MAX = 3;

/** A month of the agenda folded into one line: its key (« 2026-12 »), its dates and how many services they hold. */
export interface AgendaMonth {
  month: string;
  dates: AgendaDate[];
  count: number;
  /** Its first and last dates. */
  first: IsoDate;
  last: IsoDate;
}

/** The month of a date, as the URL names an unfolded month: « 2026-12 ». */
function monthOf(date: IsoDate): string {
  return date.slice(0, 7);
}

/**
 * Which dates show in full and which months fold into a line. In full: every date up to the end of the third week
 * that starts with the week of the first service one can book (dates before it too, such as today closed this
 * morning), stretched until it holds `NEAR_MIN` services one can book, then the rest of that month when it holds at
 * most `MONTH_TAIL_MAX` services. Every later month folds. With nothing to book, nothing folds.
 */
export function foldAgenda(dates: readonly AgendaDate[]): {
  near: AgendaDate[];
  later: AgendaMonth[];
} {
  const actionable = (date: AgendaDate) =>
    date.entries.filter((entry) => isActionable(entry.offer)).length;
  const first = dates.find((date) => actionable(date) > 0);
  if (first === undefined) return { near: [...dates], later: [] };
  const end = addDays(mondayOf(first.date), 7 * NEAR_WEEKS - 1);
  let cut = dates.length;
  let count = 0;
  for (const [index, date] of dates.entries()) {
    if (date.date > end && count >= NEAR_MIN) {
      cut = index;
      break;
    }
    count += actionable(date);
  }
  const lastMonth = dates[cut - 1]?.date.slice(0, 7);
  const tail = dates.slice(cut).filter((date) => monthOf(date.date) === lastMonth);
  if (tail.reduce((sum, date) => sum + date.entries.length, 0) <= MONTH_TAIL_MAX) {
    cut += tail.length;
  }
  const later: AgendaMonth[] = [];
  for (const date of dates.slice(cut)) {
    const month = monthOf(date.date);
    const last = later.at(-1);
    if (last?.month === month) {
      last.dates.push(date);
      last.count += date.entries.length;
      last.last = date.date;
    } else {
      later.push({
        month,
        dates: [date],
        count: date.entries.length,
        first: date.date,
        last: date.date,
      });
    }
  }
  return { near: dates.slice(0, cut), later };
}

/** The id of the row of a service in the agenda, which the way back from its page scrolls to. */
export function agendaRowId(restaurant: string, date: IsoDate): string {
  return `service-${date}-${restaurant}`;
}

/** The id of a date in the agenda, which a date of the ribbon links to. */
export function agendaDateId(date: IsoDate): string {
  return `date-${date}`;
}

/** The date an anchor of the agenda points at, the date itself or the row of a service on it; else `undefined`. */
export function anchorDate(hash: string): IsoDate | undefined {
  return /^(?:date|service)-(\d{4}-\d{2}-\d{2})(?:-|$)/u.exec(hash)?.[1];
}

/**
 * The months unfolded once the ribbon has led to `date`: those already unfolded, plus the folded month that holds
 * `date`, when one does. A date shown in full leaves them as they are.
 */
export function monthsToShow(
  date: IsoDate,
  later: readonly AgendaMonth[],
  unfolded: readonly string[] | undefined,
): string[] | undefined {
  const folded = later.find((month) => month.dates.some((one) => one.date === date));
  if (folded === undefined || unfolded?.includes(folded.month) === true) {
    return unfolded === undefined ? undefined : [...unfolded];
  }
  return [...(unfolded ?? []), folded.month];
}

/** A date of the ribbon, and where it stands among the others: the first of its month, of its week. */
export interface RibbonDay {
  date: AgendaDate;
  /** The first date of its month in the ribbon, which the name of the month stands above. */
  startsMonth: boolean;
  /** The only date of its month: the name of the month is wider than it. */
  aloneInMonth: boolean;
  /** The first date of its week, a little apart from the week before. */
  startsWeek: boolean;
}

export function ribbonDays(dates: readonly AgendaDate[]): RibbonDay[] {
  return dates.map((date, index) => {
    const before = dates[index - 1]?.date;
    const after = dates[index + 1]?.date;
    const month = monthOf(date.date);
    const startsMonth = before === undefined || monthOf(before) !== month;
    return {
      date,
      startsMonth,
      aloneInMonth: startsMonth && (after === undefined || monthOf(after) !== month),
      startsWeek: before !== undefined && mondayOf(before) !== mondayOf(date.date),
    };
  });
}

/** The name of a month over the ribbon carries its year when it is not the year of today. */
export function monthNeedsYear(date: IsoDate, today: IsoDate): boolean {
  return date.slice(0, 4) !== today.slice(0, 4);
}
