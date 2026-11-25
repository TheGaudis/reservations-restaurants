import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import type { Service } from "@/features/services/services-query";
import { formatLongDate, formatShortDate } from "@/intl/dates";

import styles from "@/features/staff/ServiceStrip.module.css";

const stripLabel = defineMessage({
  id: "staff.strip.label",
  defaultMessage: "Jours à venir",
  description: "nom accessible de la bande des prochains services, en haut de l'espace de l'équipe",
});

const dayLabel = defineMessage<{
  date: string;
  restaurant: string;
  status: string;
  booked: number;
  capacity: number;
}>({
  id: "staff.strip.day.label",
  defaultMessage:
    "{date}, {restaurant} : {status, select, cancelled {annulé} other {{booked, number} / {capacity, number} {booked, plural, one {réservé} other {réservés}}}}",
  description:
    "nom accessible d'un jour de la bande des prochains services (« mardi 6 octobre 2026, Restaurant Pédagogique : 22 / 30 réservés »)",
});

const cancelledText = defineMessage({
  id: "staff.strip.day.cancelled",
  defaultMessage: "Annulé",
  description: "état d'un service annulé, sur la bande des prochains services",
});

const seatsText = defineMessage<{ booked: number; capacity: number }>({
  id: "staff.strip.day.seats",
  defaultMessage: "{booked, number} / {capacity, number}",
  description: "couverts réservés sur la capacité, sur un jour de la bande des prochains services",
});

interface ServiceStripProps {
  /** Services from today on, in date order. */
  services: readonly Service[];
  restaurants: readonly Restaurant[];
  /** The service the page shows, marked in the strip. */
  current?: Service["id"] | undefined;
}

/** The coming days of both restaurants, one link each to its staff page. Scrolls sideways when they overflow. */
export function ServiceStrip({ services, restaurants, current }: ServiceStripProps) {
  const intl = useIntl();
  if (services.length === 0) return null;
  const nameOf = (slug: string) =>
    restaurants.find((restaurant) => restaurant.slug === slug)?.name ?? slug;
  return (
    <nav aria-label={intl.formatMessage(stripLabel)} className={styles["strip"]}>
      <ul className={styles["list"]}>
        {services.map((service) => (
          <li key={service.id}>
            <Link
              to="/staff/$restaurant/$date"
              params={{ restaurant: service.restaurant, date: service.date }}
              className={styles["day"]}
              data-accent={accentOf(service.restaurant)}
              data-cancelled={service.status === "cancelled" || undefined}
              aria-current={service.id === current ? "page" : undefined}
              aria-label={intl.formatMessage(dayLabel, {
                date: formatLongDate(service.date),
                restaurant: nameOf(service.restaurant),
                status: service.status,
                booked: service.detail.seatsBooked,
                capacity: service.detail.capacity,
              })}
            >
              <span className={styles["date"]}>{formatShortDate(service.date)}</span>
              <span className={styles["restaurant"]}>{nameOf(service.restaurant)}</span>
              <span className={styles["seats"]}>
                {service.status === "cancelled"
                  ? intl.formatMessage(cancelledText)
                  : intl.formatMessage(seatsText, {
                      booked: service.detail.seatsBooked,
                      capacity: service.detail.capacity,
                    })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
