import { createFileRoute, notFound } from "@tanstack/react-router";

import { isIsoDate } from "@/domain/dates";
import { parisDate } from "@/domain/paris";
import { loadRestaurant } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import { stripRange } from "@/features/staff/browse";
import {
  loadStaffAccounts,
  loadStaffDays,
  loadStaffService,
} from "@/features/staff/staff-service-query";
import { StaffDayScreen } from "@/features/staff/StaffDayScreen";

// The staff page of any day, reached from the planning. An unknown restaurant or a segment that is not a calendar day
// is a 404.
export const Route = createFileRoute("/staff/$restaurant/$date/")({
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  loader: async ({ context, params }) => {
    const now = Date.now();
    const today = parisDate(now);
    const strip = stripRange(params.date);
    await Promise.all([
      loadRestaurant(context.queryClient, params.restaurant),
      loadStaffDays(context.queryClient, strip.from, strip.to),
      loadStaffService(context.queryClient, params.restaurant, params.date),
      loadStaffAccounts(context.queryClient),
    ]);
    return { today, now };
  },
  pendingComponent: PagePending,
  component: StaffDayPage,
});

function StaffDayPage() {
  const { today, now } = Route.useLoaderData();
  const { restaurant, date } = Route.useParams();
  return <StaffDayScreen today={today} now={now} restaurant={restaurant} date={date} />;
}
