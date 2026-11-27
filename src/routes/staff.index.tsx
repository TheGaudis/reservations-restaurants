import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { parisDate } from "@/domain/paris";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import { stripRange } from "@/features/staff/browse";
import { knownFilters, landingDay } from "@/features/staff/next-service";
import {
  loadStaffAccounts,
  loadStaffDays,
  loadStaffService,
  staffDaysQuery,
} from "@/features/staff/staff-service-query";
import { NoUpcomingService, StaffDayScreen, useDayFilters } from "@/features/staff/StaffDayScreen";

// The landing page of the staff area: the next published day among those the filters leave (with none, the next
// one the account follows, else the next one), the other days, drafts included, as a strip.
export const Route = createFileRoute("/staff/")({
  loaderDeps: ({ search }) => ({ days: search.days, at: search.at }),
  loader: async ({ context, deps }) => {
    const today = parisDate(Date.now());
    const [restaurants, days] = await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      loadStaffDays(context.queryClient, today),
      loadStaffAccounts(context.queryClient),
    ]);
    const filters = knownFilters(
      deps,
      restaurants.map((restaurant) => restaurant.slug),
    );
    const next = days === null ? undefined : landingDay(days, filters);
    const strip = stripRange(next?.date ?? today);
    await Promise.all([
      next === undefined
        ? undefined
        : loadStaffService(context.queryClient, next.restaurant, next.date),
      loadStaffDays(context.queryClient, strip.from, strip.to),
    ]);
    return { today };
  },
  pendingComponent: PagePending,
  component: StaffHome,
});

function StaffHome() {
  const { today } = Route.useLoaderData();
  const { data: days } = useSuspenseQuery(staffDaysQuery(today));
  const next = landingDay(days, useDayFilters());
  if (next === undefined) return <NoUpcomingService today={today} />;
  return (
    <StaffDayScreen today={today} restaurant={next.restaurant} date={next.date} context="next" />
  );
}
