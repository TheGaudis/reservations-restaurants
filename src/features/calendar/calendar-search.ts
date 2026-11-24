import type { QueryClient } from "@tanstack/react-query";
import * as v from "valibot";

import {
  isIsoDate,
  isSameMonth,
  isSameWeek,
  monthCells,
  weekCells,
  type CalendarCell,
  type CalendarView,
} from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import { loadMyBookings } from "@/features/booking/bookings-query";
import { loadRestaurant } from "@/features/restaurants/restaurant-query";
import { serviceQuery, servicesBetweenQuery } from "@/features/services/services-query";

/**
 * Search params of a restaurant's calendar; the selected day is the route. `view`: the week or the month.
 * `period`: a day of the week or month shown, written only when ‹ › moved it away from the selected day. Every
 * param has a fallback: a damaged link still shows a calendar.
 */
export const CalendarSearch = v.object({
  view: v.fallback(v.optional(v.picklist(["week", "month"]), "week"), "week"),
  period: v.fallback(v.optional(v.pipe(v.string(), v.check(isIsoDate))), undefined),
});

export type CalendarSearch = v.InferOutput<typeof CalendarSearch>;

export function calendarView(search: CalendarSearch): CalendarView {
  return search.view === "month" ? "mois" : "semaine";
}

export function isSamePeriod(a: IsoDate, b: IsoDate, view: CalendarView): boolean {
  return view === "semaine" ? isSameWeek(a, b) : isSameMonth(a, b);
}

/** Squares of the week or month shown around `selected`. */
export function calendarCells(search: CalendarSearch, selected: IsoDate): CalendarCell[] {
  const anchor = search.period ?? selected;
  return search.view === "month" ? monthCells(anchor) : weekCells(anchor);
}

/** The services a calendar shows: those of its squares. */
export function shownServicesQuery(restaurant: string, search: CalendarSearch, selected: IsoDate) {
  const cells = calendarCells(search, selected);
  return servicesBetweenQuery(restaurant, cells[0]?.iso ?? selected, cells.at(-1)?.iso ?? selected);
}

/**
 * Loader step of the two calendar pages of a restaurant. The restaurant comes first: an unknown slug answers 404
 * before any service is asked for.
 */
export async function loadCalendar(
  queryClient: QueryClient,
  restaurant: string,
  search: CalendarSearch,
  selected: IsoDate,
): Promise<void> {
  await loadRestaurant(queryClient, restaurant);
  await Promise.all([
    queryClient.ensureQueryData(shownServicesQuery(restaurant, search, selected)),
    queryClient.ensureQueryData(serviceQuery(restaurant, selected)),
    loadMyBookings(queryClient),
  ]);
}
