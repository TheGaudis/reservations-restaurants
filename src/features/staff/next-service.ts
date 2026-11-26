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
 * The day `/staff` opens on: the first published one not cancelled among those `filters` leave. With no filter, the
 * first published day the caller follows, else the first published one. `days` come in date order from today on,
 * so today's service stays the next one until the day is over.
 */
export function landingDay<Day extends ListedDay>(
  days: readonly Day[],
  filters: DayFilters,
): Day | undefined {
  const published = filterDays(days, filters).filter((day) => day.status === "open");
  const unfiltered = filters.days === undefined && filters.at === undefined;
  return (unfiltered ? published.find((day) => day.following) : undefined) ?? published[0];
}

/** `filters` without a restaurant that is not one of `slugs`: a damaged link lists every restaurant. */
export function knownFilters(filters: DayFilters, slugs: readonly string[]): DayFilters {
  return filters.at === undefined || slugs.includes(filters.at)
    ? filters
    : { days: filters.days, at: undefined };
}
