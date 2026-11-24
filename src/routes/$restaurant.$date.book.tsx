import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { accentOf } from "@/features/restaurants/accent";
import { RequireRole } from "@/features/session/RequireRole";
import { formatLongDate } from "@/intl/dates";
import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/$restaurant/$date/book")({
  component: BookingPage,
});

const restaurantRoute = getRouteApi("/$restaurant");

function BookingPage() {
  const { restaurant } = restaurantRoute.useLoaderData();
  const { date } = Route.useParams();
  return (
    <RequireRole atLeast="user">
      <Page
        accent={accentOf(restaurant.slug)}
        kicker={
          <FormattedMessage
            id="booking.kicker"
            defaultMessage="{restaurant} · {date}"
            description="ligne au-dessus du titre de la page de réservation : restaurant et jour du service"
            values={{ restaurant: restaurant.name, date: formatLongDate(date) }}
          />
        }
        title={
          <FormattedMessage
            id="booking.title"
            defaultMessage="Réserver"
            description="titre de la page de réservation"
          />
        }
      />
    </RequireRole>
  );
}
