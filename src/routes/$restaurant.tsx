import { createFileRoute, Outlet, stripSearchParams } from "@tanstack/react-router";

import { CalendarSearch } from "@/features/calendar/calendar-search";
import { loadRestaurant } from "@/features/restaurants/restaurant-query";

// Parent of every public page of one restaurant: an unknown slug is a 404 before any child loads. It owns the
// search params of the calendar, so that they follow the visitor from a day to another.
export const Route = createFileRoute("/$restaurant")({
  validateSearch: CalendarSearch,
  search: { middlewares: [stripSearchParams({ view: "week" })] },
  loader: async ({ context, params }) => ({
    restaurant: await loadRestaurant(context.queryClient, params.restaurant),
  }),
  component: Outlet,
});
