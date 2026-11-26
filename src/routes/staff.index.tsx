import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { parisDate } from "@/domain/paris";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import { nextService } from "@/features/staff/next-service";
import {
  loadStaffDays,
  loadStaffService,
  staffDaysQuery,
} from "@/features/staff/staff-service-query";
import { NoUpcomingService, StaffDayScreen } from "@/features/staff/StaffDayScreen";

// The landing page of the staff area: the next published service of either restaurant, the other days, drafts
// included, as a strip.
export const Route = createFileRoute("/staff/")({
  loader: async ({ context }) => {
    const today = parisDate(Date.now());
    const [, days] = await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      loadStaffDays(context.queryClient, today),
    ]);
    const next = days === null ? undefined : nextService(days);
    if (next !== undefined) await loadStaffService(context.queryClient, next.restaurant, next.date);
    return { today };
  },
  pendingComponent: PagePending,
  component: StaffHome,
});

function StaffHome() {
  const { today } = Route.useLoaderData();
  const { data: days } = useSuspenseQuery(staffDaysQuery(today));
  const next = nextService(days);
  if (next === undefined) return <NoUpcomingService today={today} />;
  return (
    <StaffDayScreen today={today} restaurant={next.restaurant} date={next.date} context="next" />
  );
}
