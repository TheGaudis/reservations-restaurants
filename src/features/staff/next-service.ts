/** The filters of the staff list of days, from the URL. Absent: every day of both restaurants. */
export interface DayFilters {
  /** `mine`: only the days the caller follows. */
  days?: "mine" | undefined;
  /** The slug of the only restaurant whose days are listed. */
  at?: string | undefined;
}

interface ListedDay {
  restaurant: string;
  status: "draft" | "open" | "cancelled";
  following: boolean;
}

/** The days `filters` leave, in their order. */
export function filterDays<Day extends ListedDay>(
  days: readonly Day[],
  { days: which, at }: DayFilters,
): Day[] {
  return days.filter(
    (day) => (which !== "mine" || day.following) && (at === undefined || day.restaurant === at),
  );
}

/**
 * The next service pinned above the planning: the first published day the caller follows, else the first published
 * one, whatever the filters of the planning. `days` come in date order from today on, so today's service stays the
 * next one until the day is over.
 */
export function nextService<Day extends ListedDay>(days: readonly Day[]): Day | undefined {
  const published = days.filter((day) => day.status === "open");
  return published.find((day) => day.following) ?? published[0];
}

/** `filters` without a restaurant that is not one of `slugs`: a damaged link lists every restaurant. */
export function knownFilters(filters: DayFilters, slugs: readonly string[]): DayFilters {
  return filters.at === undefined || slugs.includes(filters.at)
    ? filters
    : { days: filters.days, at: undefined };
}
