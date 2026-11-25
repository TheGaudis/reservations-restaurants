import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { parisDate } from "@/domain/paris";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { servicesFromQuery } from "@/features/services/services-query";
import { PagePending } from "@/features/shell/PagePending";
import { nextService } from "@/features/staff/next-service";
import { loadStaffService } from "@/features/staff/staff-service-query";
import { NoUpcomingService, StaffDayScreen } from "@/features/staff/StaffDayScreen";

// The landing page of the staff area: the next service of either restaurant, the other days as a strip.
export const Route = createFileRoute("/staff/")({
  loader: async ({ context }) => {
    const today = parisDate(Date.now());
    const [, services] = await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      context.queryClient.ensureQueryData(servicesFromQuery(today)),
    ]);
    const next = nextService(services);
    if (next !== undefined) await loadStaffService(context.queryClient, next.restaurant, next.date);
    return { today };
  },
  pendingComponent: PagePending,
  component: StaffHome,
});

function StaffHome() {
  const { today } = Route.useLoaderData();
  const { data: services } = useSuspenseQuery(servicesFromQuery(today));
  const next = nextService(services);
  if (next === undefined) return <NoUpcomingService />;
  return (
    <StaffDayScreen today={today} restaurant={next.restaurant} date={next.date} context="next" />
  );
}
