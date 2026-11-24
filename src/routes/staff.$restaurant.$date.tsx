import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, getRouteApi, notFound } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { isIsoDate } from "@/domain/dates";
import { parisDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { serviceQuery } from "@/features/services/services-query";
import { PagePending } from "@/features/shell/PagePending";
import { StaffServiceSummary } from "@/features/staff/StaffServiceSummary";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

import styles from "@/routes/-staff-service.module.css";

export const Route = createFileRoute("/staff/$restaurant/$date")({
  beforeLoad: ({ params }) => {
    if (!isIsoDate(params.date)) throw notFound();
  },
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(serviceQuery(params.restaurant, params.date));
    return { today: parisDate(Date.now()) };
  },
  pendingComponent: PagePending,
  component: StaffServicePage,
});

const restaurantRoute = getRouteApi("/staff/$restaurant");

// Phase 5 puts the bookings, the edit form and the print view here.
function StaffServicePage() {
  const { restaurant } = restaurantRoute.useLoaderData();
  const { today } = Route.useLoaderData();
  const { date } = Route.useParams();
  const { data: service } = useSuspenseQuery(serviceQuery(restaurant.slug, date));
  return (
    <Page accent={accentOf(restaurant.slug)} kicker={restaurant.name} title={formatLongDate(date)}>
      {service === null ? (
        <Note tone="warning">
          <FormattedMessage
            id="staff.service.none"
            defaultMessage="Ce restaurant n'est pas ouvert ce jour-là."
            description="page d'un jour côté équipe : aucun service à cette date"
          />
        </Note>
      ) : (
        <StaffServiceSummary service={service} />
      )}
      <div className={styles["actions"]}>
        {service === null && date >= today ? (
          <ButtonLink
            to="/staff/$restaurant/open"
            params={{ restaurant: restaurant.slug }}
            search={{ date }}
            variant="primary"
          >
            <FormattedMessage
              id="staff.service.open"
              defaultMessage="Ouvrir ce jour"
              description="page d'un jour côté équipe : lien vers l'ouverture de ce jour"
            />
          </ButtonLink>
        ) : null}
        <ButtonLink to="/$restaurant/$date" params={{ restaurant: restaurant.slug, date }}>
          <FormattedMessage
            id="staff.service.public"
            defaultMessage="Voir la page publique"
            description="page d'un jour côté équipe : lien vers la page du jour que voient les usagers"
          />
        </ButtonLink>
      </div>
    </Page>
  );
}
