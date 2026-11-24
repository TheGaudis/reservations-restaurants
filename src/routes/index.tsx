import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { parisDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { ServiceCard } from "@/features/services/ServiceCard";
import { servicesFromQuery } from "@/features/services/services-query";
import { ColumnsPending } from "@/features/shell/PagePending";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Panel, PanelDescription, PanelTitle } from "@/ui/layout/Panel";

import styles from "@/routes/-index.module.css";

// Reference for a page that reads the backend: the loader preloads every query, the component reads them with
// suspense queries, and the router's pending and error components cover the rest. The loader also fixes « today »,
// so that rendering never reads the clock.
export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    const today = parisDate(Date.now());
    await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      context.queryClient.ensureQueryData(servicesFromQuery(today)),
    ]);
    return { today };
  },
  pendingComponent: ColumnsPending,
  component: HomePage,
});

// One column per restaurant on a wide screen; a service sits in the column of its restaurant, on the row its date
// gives it, so the page still reads from the next service to the last. On a narrow screen: one list in date order.
function HomePage() {
  const { today } = Route.useLoaderData();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: services } = useSuspenseQuery(servicesFromQuery(today));
  const columns = new Map(restaurants.map((restaurant, index) => [restaurant.slug, index + 1]));
  const names = new Map(restaurants.map((restaurant) => [restaurant.slug, restaurant.name]));
  const open = services.filter((service) => service.status === "open");
  return (
    <main className={styles["main"]}>
      <h1 className="visually-hidden">
        <FormattedMessage
          id="home.title"
          defaultMessage="Réservations"
          description="titre de la page d'accueil, lu par les lecteurs d'écran : l'en-tête montre déjà le nom du site"
        />
      </h1>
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
      {open.length === 0 ? (
        <p className={styles["empty"]}>
          <FormattedMessage
            id="home.empty"
            defaultMessage="Aucun service n'est ouvert pour le moment."
            description="accueil sans aucun service à venir"
          />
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
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
