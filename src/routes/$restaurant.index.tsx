import { createFileRoute } from "@tanstack/react-router";

import { parisDate } from "@/domain/paris";
import { loadCalendar } from "@/features/calendar/calendar-search";
import { RestaurantDay } from "@/features/calendar/RestaurantDay";
import { CalendarPending } from "@/features/shell/PagePending";

// Calendar of a restaurant on today. The loader fixes « today » and « now »: rendering never reads the clock.
export const Route = createFileRoute("/$restaurant/")({
  loaderDeps: ({ search }) => ({ view: search.view, period: search.period }),
  loader: async ({ context, params, deps }) => {
    const now = Date.now();
    const today = parisDate(now);
    await loadCalendar(context.queryClient, params.restaurant, deps, today);
    return { today, now };
  },
  pendingComponent: CalendarPending,
  component: RestaurantCalendarPage,
});

function RestaurantCalendarPage() {
  const { today, now } = Route.useLoaderData();
  return <RestaurantDay date={undefined} today={today} now={now} />;
}
