import { createFileRoute, notFound } from "@tanstack/react-router";

import { isIsoDate } from "@/domain/dates";
import { parisDate } from "@/domain/paris";
import { loadRestaurant } from "@/features/restaurants/restaurant-query";
import { servicesFromQuery } from "@/features/services/services-query";
import { PagePending } from "@/features/shell/PagePending";
import { loadStaffService } from "@/features/staff/staff-service-query";
import { StaffDayScreen } from "@/features/staff/StaffDayScreen";

// The staff page of any day, the same screen as `/staff`. An unknown restaurant or a segment that is not a
// calendar day is a 404.
export const Route = createFileRoute("/staff/$restaurant/$date/")({
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  loader: async ({ context, params }) => {
    const today = parisDate(Date.now());
    await Promise.all([
      loadRestaurant(context.queryClient, params.restaurant),
      context.queryClient.ensureQueryData(servicesFromQuery(today)),
      loadStaffService(context.queryClient, params.restaurant, params.date),
    ]);
    return { today };
  },
  pendingComponent: PagePending,
  component: StaffDayPage,
});

function StaffDayPage() {
  const { today } = Route.useLoaderData();
  const { restaurant, date } = Route.useParams();
  return <StaffDayScreen today={today} restaurant={restaurant} date={date} context="day" />;
}
