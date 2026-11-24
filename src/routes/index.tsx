import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { parisDate } from "@/domain/paris";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { ServiceCard } from "@/features/services/ServiceCard";
import { servicesFromQuery } from "@/features/services/services-query";
import { Page } from "@/ui/layout/Page";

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
  component: HomePage,
});

function HomePage() {
  const { today } = Route.useLoaderData();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: services } = useSuspenseQuery(servicesFromQuery(today));
  const names = new Map(restaurants.map((restaurant) => [restaurant.slug, restaurant.name]));
  const open = services.filter((service) => service.status === "open");
  return (
    <Page
      title={
        <FormattedMessage
          id="home.title"
          defaultMessage="Réservations"
          description="titre de la page d'accueil"
        />
      }
    >
      {open.length === 0 ? (
        <p>
          <FormattedMessage
            id="home.empty"
            defaultMessage="Aucun service n'est ouvert pour le moment."
            description="accueil sans aucun service à venir"
          />
        </p>
      ) : (
        <ul className={styles["list"]}>
          {open.map((service) => (
            <li key={service.id}>
              <ServiceCard
                service={service}
                restaurantName={names.get(service.restaurant) ?? service.restaurant}
              />
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
