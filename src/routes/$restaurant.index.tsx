import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/$restaurant/")({
  component: RestaurantCalendarPage,
});

const restaurantRoute = getRouteApi("/$restaurant");

function RestaurantCalendarPage() {
  const { restaurant } = restaurantRoute.useLoaderData();
  return (
    <Page title={restaurant.name}>
      <p>{restaurant.description}</p>
    </Page>
  );
}
