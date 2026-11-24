import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { formatLongDate } from "@/intl/dates";
import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/$restaurant/$date/")({
  component: ServicePage,
});

const restaurantRoute = getRouteApi("/$restaurant");

function ServicePage() {
  const { restaurant } = restaurantRoute.useLoaderData();
  const { date } = Route.useParams();
  return <Page kicker={restaurant.name} title={formatLongDate(date)} />;
}
