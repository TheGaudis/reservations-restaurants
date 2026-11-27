// How staff browse days: the ranges of the staff list each view reads, and how the planning and the strip group the
// days by date. Without React.
import { addDays, firstOfMonth, mondayOf, utcTime } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import { filterDays, type DayFilters } from "@/features/staff/next-service";

/** How `/staff/planning` shows the days: whole weeks as a list, or a month as a calendar. */
export type PlanningView = "list" | "month";

/** A range of the staff list of days, both ends included. */
export interface DayRange {
  from: IsoDate;
  to: IsoDate;
}

/** What the URL of the planning says about the weeks of the list; absent, the default ones. */
export interface WeeksSearch {
  from?: IsoDate | undefined;
  to?: IsoDate | undefined;
}

/** How many weeks the list shows at first, from the Monday of this week. */
const WEEKS_SHOWN = 6;
/** What « Semaines précédentes » and « Semaines suivantes » add to the list. */
export const EARLIER_DAYS = 14;
export const LATER_DAYS = 28;

/**
 * The list: whole weeks from Monday to Sunday, from this week (or the week of `from`) to six weeks after this week
 * (or after `from`, when later), unless `to` says otherwise.
 */
export function weeksRange(search: WeeksSearch, today: IsoDate): DayRange {
  const from = mondayOf(search.from ?? today);
  const defaultTo = addDays(mondayOf(from > today ? from : today), WEEKS_SHOWN * 7 - 1);
  const to = search.to === undefined || search.to < from ? defaultTo : search.to;
  return { from, to: addDays(mondayOf(to), 6) };
}

/** The six weeks of the month calendar showing `on`. */
export function monthRange(on: IsoDate): DayRange {
  const from = mondayOf(firstOfMonth(on));
  return { from, to: addDays(from, 41) };
}

/** The strip of a day page: four whole weeks, from the week before the one of `date` to two weeks after it. */
export function stripRange(date: IsoDate): DayRange {
  const monday = mondayOf(date);
  return { from: addDays(monday, -7), to: addDays(monday, 20) };
}

/** Where the planning opens to show `date` in `view`: its search params and the hash of the row to scroll to. */
export function planningTarget(
  view: PlanningView,
  date: IsoDate,
  today: IsoDate,
): { search: { from?: IsoDate; on?: IsoDate }; hash: string } {
  if (view === "month") return { search: { on: date }, hash: "" };
  const shown = weeksRange({}, today);
  const hash = `day-${date}`;
  if (date >= shown.from && date <= shown.to) return { search: {}, hash };
  return { search: { from: mondayOf(date) }, hash };
}

interface ListedDay {
  id: string;
  date: IsoDate;
  restaurant: string;
  status: "draft" | "open" | "cancelled";
  following: boolean;
}

/** One date and its days, one per restaurant at most, in the order of the restaurants. */
export interface PlannedDate<Day> {
  date: IsoDate;
  days: Day[];
  /** No restaurant (among the chosen ones) opens that date, filters on followed days aside. */
  nothing: boolean;
  weekend: boolean;
}

export interface PlannedWeek<Day> {
  monday: IsoDate;
  dates: PlannedDate<Day>[];
}

function isWeekend(date: IsoDate): boolean {
  const weekday = new Date(utcTime(date)).getUTCDay();
  return weekday === 0 || weekday === 6;
}

/** `days` of one date in the order of `restaurants` (slugs, as `restaurants.list` answers them). */
function inRestaurantOrder<Day extends ListedDay>(
  days: readonly Day[],
  restaurants: readonly string[],
): Day[] {
  const rank = (day: Day) => {
    const index = restaurants.indexOf(day.restaurant);
    return index === -1 ? restaurants.length : index;
  };
  return days.toSorted((a, b) => rank(a) - rank(b));
}

/** Every date of `range`, each with its days after `filters`, in the order of `restaurants`. */
export function plannedDates<Day extends ListedDay>(
  days: readonly Day[],
  filters: DayFilters,
  range: DayRange,
  restaurants: readonly string[],
): PlannedDate<Day>[] {
  const ofRestaurant = filterDays(days, { at: filters.at });
  const shown = filterDays(days, filters);
  const dates: PlannedDate<Day>[] = [];
  for (let date = range.from; date <= range.to; date = addDays(date, 1)) {
    dates.push({
      date,
      days: inRestaurantOrder(
        shown.filter((day) => day.date === date),
        restaurants,
      ),
      nothing: !ofRestaurant.some((day) => day.date === date),
      weekend: isWeekend(date),
    });
  }
  return dates;
}

/**
 * The weeks of `range` for the list: per date, its days; a weekday with nothing planned stays as an empty row, a
 * weekend only when something is planned. With `days=mine`, only the dates with a followed day. The `picked` date
 * stays in any case.
 */
export function plannedWeeks<Day extends ListedDay>(
  days: readonly Day[],
  filters: DayFilters,
  range: DayRange,
  restaurants: readonly string[],
  picked?: IsoDate,
): PlannedWeek<Day>[] {
  const weeks: PlannedWeek<Day>[] = [];
  for (const planned of plannedDates(days, filters, range, restaurants)) {
    const monday = mondayOf(planned.date);
    let week = weeks.at(-1);
    if (week === undefined || week.monday !== monday) {
      week = { monday, dates: [] };
      weeks.push(week);
    }
    const kept =
      planned.days.length > 0 ||
      planned.date === picked ||
      (filters.days !== "mine" && planned.nothing && !planned.weekend);
    if (kept) week.dates.push(planned);
  }
  return weeks;
}

/** One date of the strip: its days in the order of the restaurants, and whether it starts a week of the strip. */
export interface StripDate<Day> {
  date: IsoDate;
  days: Day[];
  firstOfWeek: boolean;
}

/**
 * The strip: the dates that have a day `filters` leave, each with those days in the order of `restaurants`. The day
 * the page shows (`current`) stays even when the filters would hide it.
 */
export function stripDates<Day extends ListedDay>(
  days: readonly Day[],
  filters: DayFilters,
  current: Day["id"] | undefined,
  restaurants: readonly string[],
): StripDate<Day>[] {
  const shown = filterDays(days, filters);
  const kept = days.filter((day) => day.id === current || shown.includes(day));
  const dates: StripDate<Day>[] = [];
  for (const day of kept) {
    const last = dates.at(-1);
    if (last !== undefined && last.date === day.date) {
      last.days = inRestaurantOrder([...last.days, day], restaurants);
      continue;
    }
    dates.push({
      date: day.date,
      days: [day],
      firstOfWeek: last === undefined || mondayOf(last.date) !== mondayOf(day.date),
    });
  }
  return dates;
}

/** How a day reads in a list: a draft, cancelled, a takeaway day, or a menu day open to bookings. */
export function dayState(day: {
  status: "draft" | "open" | "cancelled";
  detail: { mode: "menu" | "items" };
}): "draft" | "cancelled" | "takeaway" | "open" {
  if (day.status === "draft") return "draft";
  if (day.status === "cancelled") return "cancelled";
  return day.detail.mode === "items" ? "takeaway" : "open";
}
