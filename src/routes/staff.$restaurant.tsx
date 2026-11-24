import { createFileRoute, Outlet } from "@tanstack/react-router";

import { loadRestaurant } from "@/features/restaurants/restaurant-query";

// Parent of the staff pages of one restaurant: an unknown slug is a 404 before any child loads.
export const Route = createFileRoute("/staff/$restaurant")({
  loader: async ({ context, params }) => ({
    restaurant: await loadRestaurant(context.queryClient, params.restaurant),
  }),
  component: Outlet,
});
