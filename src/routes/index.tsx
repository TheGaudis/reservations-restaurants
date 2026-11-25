import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { parisDate } from "@/domain/paris";
import { activeBookingOn, loadMyBookings } from "@/features/booking/bookings-query";
import { useMyBookings } from "@/features/booking/use-my-bookings";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { ServiceCard } from "@/features/services/ServiceCard";
import { servicesFromQuery } from "@/features/services/services-query";
import { meQuery } from "@/features/session/me";
import { useSession } from "@/features/session/session-context";
import { BrandCard } from "@/features/shell/BrandCard";
import { ColumnsPending } from "@/features/shell/PagePending";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Panel, PanelDescription, PanelTitle } from "@/ui/layout/Panel";
import { ViewToggle } from "@/ui/toggle/ViewToggle";

import styles from "@/routes/-index.module.css";

const filterLabel = defineMessage({
  id: "home.filter.label",
  defaultMessage: "Restaurant affiché",
  description: "nom du groupe de boutons qui filtre les services de l'accueil par restaurant",
});

const allRestaurants = defineMessage({
  id: "home.filter.all",
  defaultMessage: "Tous",
  description: "segment du filtre de l'accueil qui montre les services des deux restaurants",
});

/** Value of the « all restaurants » segment; never a slug, and never written in the URL. */
const ALL = "";

// Reference for a page that reads the backend: the loader preloads every query, the component reads them with
// suspense queries, and the router's pending and error components cover the rest. The loader also fixes « today »,
// so that rendering never reads the clock.
export const Route = createFileRoute("/")({
  // `restaurant`: the slug of the only restaurant whose services are listed. A slug that is not one shows all.
  validateSearch: v.object({
    restaurant: v.fallback(v.optional(v.string()), undefined),
  }),
  loader: async ({ context }) => {
    const today = parisDate(Date.now());
    await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      context.queryClient.ensureQueryData(servicesFromQuery(today)),
      loadMyBookings(context.queryClient),
    ]);
    return { today };
  },
  pendingComponent: ColumnsPending,
  component: HomePage,
});

// One column per restaurant on a wide screen; a service sits in the column of its restaurant, on the row its date
// gives it, so the page still reads from the next service to the last. On a narrow screen: one list in date order.
function HomePage() {
  const intl = useIntl();
  const navigate = useNavigate();
  const { today } = Route.useLoaderData();
  const search = Route.useSearch();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: services } = useSuspenseQuery(servicesFromQuery(today));
  const { data: me } = useSuspenseQuery(meQuery);
  const session = useSession();
  const { bookings = [] } = useMyBookings();
  const columns = new Map(restaurants.map((restaurant, index) => [restaurant.slug, index + 1]));
  const names = new Map(restaurants.map((restaurant) => [restaurant.slug, restaurant.name]));
  const only =
    search.restaurant !== undefined && names.has(search.restaurant) ? search.restaurant : ALL;
  const open = services.filter(
    (service) => service.status === "open" && (only === ALL || service.restaurant === only),
  );
  return (
    <main className={styles["main"]}>
      <h1 className="visually-hidden">
        <FormattedMessage
          id="home.title"
          defaultMessage="Réservations"
          description="titre de la page d'accueil, lu par les lecteurs d'écran : la barre du haut montre déjà le nom du site"
        />
      </h1>
      {/* Not while the stored session is being checked: the card would flash before a signed-in account. */}
      {me === null && !session.loading ? (
        <BrandCard restaurantNames={restaurants.map((restaurant) => restaurant.name)} />
      ) : null}
      <div className={styles["columns"]}>
        {restaurants.map((restaurant) => (
          <Panel key={restaurant.slug} accent={accentOf(restaurant.slug)}>
            <PanelTitle level={2}>
              <Link to="/$restaurant" params={{ restaurant: restaurant.slug }}>
                {restaurant.name}
              </Link>
            </PanelTitle>
            <PanelDescription>{restaurant.description}</PanelDescription>
            <ButtonLink to="/$restaurant" params={{ restaurant: restaurant.slug }} size="small">
              <FormattedMessage
                id="home.restaurant.calendar"
                defaultMessage="Voir le calendrier"
                description="lien d'un restaurant de l'accueil vers son calendrier"
              />
            </ButtonLink>
          </Panel>
        ))}
      </div>
      <ViewToggle
        aria-label={intl.formatMessage(filterLabel)}
        size="small"
        className={styles["filter"]}
        items={[
          { value: ALL, label: intl.formatMessage(allRestaurants) },
          ...restaurants.map((restaurant) => ({ value: restaurant.slug, label: restaurant.name })),
        ]}
        value={only}
        onValueChange={(next) => {
          void navigate({
            to: "/",
            search: { restaurant: next === ALL ? undefined : next },
            replace: true,
            resetScroll: false,
          });
        }}
      />
      {open.length === 0 ? (
        <p className={styles["empty"]}>
          {only === ALL ? (
            <FormattedMessage
              id="home.empty"
              defaultMessage="Aucun service n'est ouvert pour le moment."
              description="accueil sans aucun service à venir"
            />
          ) : (
            <FormattedMessage
              id="home.empty.filtered"
              defaultMessage="Aucun service n'est ouvert pour le moment dans ce restaurant."
              description="accueil filtré sur un restaurant qui n'a aucun service à venir"
            />
          )}
        </p>
      ) : (
        <ul className={`${styles["columns"]} ${styles["list"]}`}>
          {open.map((service) => (
            <li
              key={service.id}
              className={styles["item"]}
              data-column={columns.get(service.restaurant)}
            >
              <ServiceCard
                service={service}
                variant="list"
                restaurantName={names.get(service.restaurant) ?? service.restaurant}
                booked={activeBookingOn(bookings, service.id) !== undefined}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
