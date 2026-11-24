import { createFileRoute } from "@tanstack/react-router";

import { parisDate } from "@/domain/paris";
import { loadCalendar } from "@/features/calendar/calendar-search";
import { RestaurantDay } from "@/features/calendar/RestaurantDay";
import { CalendarPending } from "@/features/shell/PagePending";

// Service page: the calendar of the restaurant with the day of the route selected, and its card.
export const Route = createFileRoute("/$restaurant/$date/")({
  loaderDeps: ({ search }) => ({ view: search.view, period: search.period }),
  loader: async ({ context, params, deps }) => {
    const now = Date.now();
    await loadCalendar(context.queryClient, params.restaurant, deps, params.date);
    return { today: parisDate(now), now };
  },
  pendingComponent: CalendarPending,
  component: ServicePage,
});

function ServicePage() {
  const { today, now } = Route.useLoaderData();
  const { date } = Route.useParams();
  return <RestaurantDay date={date} today={today} now={now} />;
}
