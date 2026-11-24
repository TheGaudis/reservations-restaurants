import { createFileRoute, getRouteApi, notFound } from "@tanstack/react-router";

import { isIsoDate } from "@/domain/dates";
import { formatLongDate } from "@/intl/dates";
import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/staff/$restaurant/$date")({
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  component: StaffServicePage,
});

const restaurantRoute = getRouteApi("/staff/$restaurant");

function StaffServicePage() {
  const { restaurant } = restaurantRoute.useLoaderData();
  const { date } = Route.useParams();
  return <Page kicker={restaurant.name} title={formatLongDate(date)} />;
}
