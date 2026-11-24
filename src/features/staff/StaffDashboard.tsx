import { Link } from "@tanstack/react-router";
import { useId } from "react";
import { FormattedMessage } from "react-intl";

import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import type { Service } from "@/features/services/services-query";
import { SeatsPill } from "@/features/staff/SeatsPill";
import { formatLongDate } from "@/intl/dates";
import { Panel, PanelTitle } from "@/ui/layout/Panel";

import styles from "@/features/staff/StaffDashboard.module.css";

// Drawn in a disc before « Ouvrir un jour »; the link is named by its text alone.
const PLUS = "+";

function ServiceState({ service }: { service: Service }) {
  if (service.status === "cancelled") {
    return (
      <span className={styles["cancelled"]}>
        <FormattedMessage
          id="staff.dashboard.cancelled"
          defaultMessage="Annulé"
          description="tableau de bord de l'équipe : état d'un service annulé"
        />
      </span>
    );
  }
  const { detail } = service;
  if (detail.mode === "menu") {
    return <SeatsPill capacity={detail.capacity} seatsBooked={detail.seatsBooked} />;
  }
  return (
    <span className={styles["mode"]}>
      <FormattedMessage
        id="staff.dashboard.items"
        defaultMessage="Plats à emporter"
        description="tableau de bord de l'équipe : service de plats à emporter, sans jauge de couverts"
      />
    </span>
  );
}

interface RestaurantColumnProps {
  restaurant: Restaurant;
  /** Its services from today on, in date order. */
  services: readonly Service[];
}

function RestaurantColumn({ restaurant, services }: RestaurantColumnProps) {
  const titleId = useId();
  return (
    <Panel accent={accentOf(restaurant.slug)} labelledBy={titleId}>
      <PanelTitle level={2} id={titleId}>
        {restaurant.name}
      </PanelTitle>
      <Link
        to="/staff/$restaurant/open"
        params={{ restaurant: restaurant.slug }}
        className={styles["open"]}
      >
        <span className={styles["plus"]} aria-hidden="true">
          {PLUS}
        </span>
        <FormattedMessage
          id="staff.dashboard.open"
          defaultMessage="Ouvrir un jour"
          description="tableau de bord de l'équipe : lien vers le formulaire d'ouverture d'un jour du restaurant"
        />
      </Link>
      {services.length === 0 ? (
        <p className={styles["empty"]}>
          <FormattedMessage
            id="staff.dashboard.empty"
            defaultMessage="Aucun jour ouvert à venir."
            description="tableau de bord de l'équipe : restaurant sans service à venir"
          />
        </p>
      ) : (
        <ul className={styles["list"]}>
          {services.map((service) => (
            <li
              key={service.id}
              className={styles["row"]}
              data-cancelled={service.status === "cancelled" || undefined}
            >
              <Link
                to="/staff/$restaurant/$date"
                params={{ restaurant: service.restaurant, date: service.date }}
                className={styles["date"]}
              >
                {formatLongDate(service.date)}
              </Link>
              <ServiceState service={service} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

interface StaffDashboardProps {
  restaurants: readonly Restaurant[];
  /** Services of every restaurant from today on, in date order. */
  services: readonly Service[];
}

/** One column per restaurant: the way to open a day, then its coming services and how full each one is. */
export function StaffDashboard({ restaurants, services }: StaffDashboardProps) {
  return (
    <main className={styles["columns"]}>
      <h1 className="visually-hidden">
        <FormattedMessage
          id="staff.dashboard.title"
          defaultMessage="Équipe"
          description="titre du tableau de bord de l'équipe"
        />
      </h1>
      {restaurants.map((restaurant) => (
        <RestaurantColumn
          key={restaurant.slug}
          restaurant={restaurant}
          services={services.filter((service) => service.restaurant === restaurant.slug)}
        />
      ))}
    </main>
  );
}
