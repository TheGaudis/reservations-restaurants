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

/** What the planning pins above its days. */
export interface PinnedDays<Day> {
  /** The published days of the soonest date that has one: both restaurants when both open it. */
  next: Day[];
  /** The first published day the caller follows, when it comes later and none of `next` is followed. */
  followed: Day | undefined;
}

/**
 * The days pinned above the planning, whatever its filters; both restaurants of a date in the order of `restaurants`.
 * `days` come in date order from today on, so today's service stays the next one until the day is over.
 */
export function pinnedDays<Day extends ListedDay & { date: string }>(
  days: readonly Day[],
  restaurants: readonly string[],
): PinnedDays<Day> {
  const published = days.filter((day) => day.status === "open");
  const first = published[0];
  if (first === undefined) return { next: [], followed: undefined };
  const rank = (day: Day) => restaurants.indexOf(day.restaurant);
  const next = published
    .filter((day) => day.date === first.date)
    .toSorted((a, b) => rank(a) - rank(b));
  const followed = next.some((day) => day.following)
    ? undefined
    : published.find((day) => day.following);
  return { next, followed };
}

/** `filters` without a restaurant that is not one of `slugs`: a damaged link lists every restaurant. */
export function knownFilters(filters: DayFilters, slugs: readonly string[]): DayFilters {
  return filters.at === undefined || slugs.includes(filters.at)
    ? filters
    : { days: filters.days, at: undefined };
}
