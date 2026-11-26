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
    "{date}, {restaurant} : {status, select, cancelled {annulé} takeaway {plats à emporter} other {{booked, number} / {capacity, number} {booked, plural, one {réservé} other {réservés}}}}",
  description:
    "nom accessible d'un jour de la bande des prochains services (« mardi 6 octobre 2026, Restaurant Pédagogique : 22 / 30 réservés ») ; {status} : cancelled, takeaway ou open",
});

const cancelledText = defineMessage({
  id: "staff.strip.day.cancelled",
  defaultMessage: "Annulé",
  description: "état d'un service annulé, sur la bande des prochains services",
});

const takeawayText = defineMessage({
  id: "staff.strip.day.takeaway",
  defaultMessage: "À emporter",
  description: "jour de plats à emporter, sur la bande des prochains services",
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
            <StripDay
              service={service}
              restaurantName={nameOf(service.restaurant)}
              current={service.id === current}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

interface StripDayProps {
  service: Service;
  restaurantName: string;
  current: boolean;
}

/** One day of the strip: its date, its restaurant, and its seats booked, or what replaces them. */
function StripDay({ service, restaurantName, current }: StripDayProps) {
  const intl = useIntl();
  const { detail } = service;
  const counts =
    detail.mode === "menu"
      ? { booked: detail.seatsBooked, capacity: detail.capacity }
      : { booked: 0, capacity: 0 };
  let status: "cancelled" | "takeaway" | "open" = "open";
  if (service.status === "cancelled") status = "cancelled";
  else if (detail.mode === "items") status = "takeaway";
  const shown = {
    cancelled: () => intl.formatMessage(cancelledText),
    takeaway: () => intl.formatMessage(takeawayText),
    open: () => intl.formatMessage(seatsText, counts),
  }[status]();
  return (
    <Link
      to="/staff/$restaurant/$date"
      params={{ restaurant: service.restaurant, date: service.date }}
      className={styles["day"]}
      data-accent={accentOf(service.restaurant)}
      data-cancelled={service.status === "cancelled" || undefined}
      aria-current={current ? "page" : undefined}
      aria-label={intl.formatMessage(dayLabel, {
        date: formatLongDate(service.date),
        restaurant: restaurantName,
        status,
        ...counts,
      })}
    >
      <span className={styles["date"]}>{formatShortDate(service.date)}</span>
      <span className={styles["restaurant"]}>{restaurantName}</span>
      <span className={styles["seats"]}>{shown}</span>
    </Link>
  );
}
