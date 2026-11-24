import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/staff/$restaurant/open")({
  component: OpenDayPage,
});

const restaurantRoute = getRouteApi("/staff/$restaurant");

function OpenDayPage() {
  const { restaurant } = restaurantRoute.useLoaderData();
  return (
    <Page
      kicker={restaurant.name}
      title={
        <FormattedMessage
          id="staff.open.title"
          defaultMessage="Ouvrir un jour"
          description="titre de la page où l'équipe ouvre un jour de service"
        />
      }
    />
  );
}
