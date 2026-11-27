import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import { mondayOf } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import {
  dayState,
  planningTarget,
  type PlanningView,
  type StripDate,
} from "@/features/staff/browse";
import { dayLinkName } from "@/features/staff/staff-messages";
import type { StaffListDay } from "@/features/staff/staff-service-query";
import { formatDayMonth, formatShortDate } from "@/intl/dates";
import { ChevronPrevIcon } from "@/ui/icons";
import { revealSideways } from "@/ui/reveal";

import styles from "@/features/staff/ServiceStrip.module.css";

const stripLabel = defineMessage({
  id: "staff.strip.label",
  defaultMessage: "Jours proches",
  description:
    "nom accessible de la bande des jours en haut d'une page de jour côté équipe : la semaine d'avant, celle du jour et les deux suivantes",
});

const planningText = defineMessage({
  id: "staff.strip.planning",
  defaultMessage: "Planning",
  description:
    "lien fixe à gauche de la bande des jours côté équipe, précédé d'une flèche : revient au planning (liste ou mois) sur le jour affiché",
});

const followedText = defineMessage({
  id: "staff.strip.day.followed",
  defaultMessage: "Suivi",
  description: "marque d'un jour que le compte suit, sur la bande des jours",
});

const cancelledText = defineMessage({
  id: "staff.strip.day.cancelled",
  defaultMessage: "Annulé",
  description: "état d'un service annulé, sur la bande des jours",
});

const draftText = defineMessage({
  id: "staff.strip.day.draft",
  defaultMessage: "Brouillon",
  description: "jour encore en brouillon, invisible pour les usagers, sur la bande des jours",
});

const takeawayText = defineMessage<{ orders: number }>({
  id: "staff.strip.day.orders",
  defaultMessage: "{orders, plural, one {# commande} other {# commandes}}",
  description:
    "jour publié de plats à emporter, sur la bande des jours : ses commandes en cours, à la place des couverts",
});

const seatsText = defineMessage<{ booked: number; capacity: number }>({
  id: "staff.strip.day.seats",
  defaultMessage: "{booked, number} / {capacity, number}",
  description: "couverts réservés sur la capacité, sur un jour de la bande des jours",
});

const weekText = defineMessage<{ monday: string }>({
  id: "staff.strip.week",
  defaultMessage: "Sem. du {monday}",
  description:
    "repère du début d'une semaine dans la bande des jours côté équipe (« Sem. du 30 nov. »)",
});

interface ServiceStripProps {
  /** The dates of the strip, each with its days in the order of the restaurants. */
  dates: readonly StripDate<StaffListDay>[];
  restaurants: readonly Restaurant[];
  /** The date the page shows: the strip opens on it, and the planning link leads to it. */
  date: IsoDate;
  /** The service the page shows, marked in the strip. */
  current: StaffListDay["id"] | undefined;
  today: IsoDate;
  /** The view of the planning the link opens. */
  view: PlanningView;
}

/**
 * The days around the one a page shows, drafts included, both restaurants: a link back to the planning on that date
 * that stays in place, then one card per date, holding a link per restaurant open that day. The cards scroll sideways,
 * opened on the date shown.
 */
export function ServiceStrip({
  dates,
  restaurants,
  date,
  current,
  today,
  view,
}: ServiceStripProps) {
  const intl = useIntl();
  const planning = planningTarget(view, date, today);
  const nameOf = (slug: string) =>
    restaurants.find((restaurant) => restaurant.slug === slug)?.name ?? slug;
  const opening = dates.find((planned) => planned.date >= date)?.date;
  return (
    <nav aria-label={intl.formatMessage(stripLabel)} className={styles["strip"]}>
      <div className={styles["fixed"]}>
        <Link
          to="/staff"
          search={(previous) => ({ ...previous, ...planning.search })}
          hash={planning.hash}
          className={styles["planning"]}
        >
          <ChevronPrevIcon />
          {intl.formatMessage(planningText)}
        </Link>
      </div>
      <ul className={styles["list"]}>
        {dates.map((planned) => (
          <li
            key={planned.date}
            ref={planned.date === opening ? revealSideways : undefined}
            className={styles["item"]}
            data-past={planned.date < today || undefined}
          >
            {planned.firstOfWeek ? (
              <span className={styles["week"]}>
                {intl.formatMessage(weekText, { monday: formatDayMonth(mondayOf(planned.date)) })}
              </span>
            ) : null}
            <StripDateGroup planned={planned} nameOf={nameOf} current={current} />
          </li>
        ))}
      </ul>
    </nav>
  );
}

interface StripDateGroupProps {
  planned: StripDate<StaffListDay>;
  nameOf: (slug: string) => string;
  current: StaffListDay["id"] | undefined;
}

/** One date: written once, above a link per restaurant open that day, side by side in one card. */
function StripDateGroup({ planned, nameOf, current }: StripDateGroupProps) {
  const shown = planned.days.find((day) => day.id === current) ?? planned.days[0];
  return (
    <div
      className={styles["group"]}
      data-count={planned.days.length}
      data-accent={shown === undefined ? undefined : accentOf(shown.restaurant)}
    >
      <span className={styles["date"]} aria-hidden="true">
        {formatShortDate(planned.date)}
      </span>
      {planned.days.map((day) => (
        <StripDay
          key={day.id}
          day={day}
          restaurantName={nameOf(day.restaurant)}
          current={day.id === current}
        />
      ))}
    </div>
  );
}

interface StripDayProps {
  day: StaffListDay;
  restaurantName: string;
  current: boolean;
}

/** One restaurant on one date: its name, and its seats booked or what replaces them (a draft, …). */
function StripDay({ day, restaurantName, current }: StripDayProps) {
  const intl = useIntl();
  const { detail } = day;
  const counts =
    detail.mode === "menu"
      ? { booked: detail.seatsBooked, capacity: detail.capacity }
      : { booked: 0, capacity: 0 };
  const status = dayState(day);
  const shown = {
    draft: () => intl.formatMessage(draftText),
    cancelled: () => intl.formatMessage(cancelledText),
    takeaway: () =>
      intl.formatMessage(takeawayText, { orders: detail.mode === "items" ? detail.orders : 0 }),
    open: () => intl.formatMessage(seatsText, counts),
  }[status]();
  return (
    <Link
      to="/staff/$restaurant/$date"
      params={{ restaurant: day.restaurant, date: day.date }}
      className={styles["day"]}
      data-accent={accentOf(day.restaurant)}
      // Not `data-status`: the router's `Link` sets it to « active » on the current page.
      data-day-status={day.status}
      aria-current={current ? "page" : undefined}
      aria-label={dayLinkName(intl, day, restaurantName)}
    >
      <span className={styles["top"]}>
        <span className={styles["restaurant"]}>{restaurantName}</span>
        {day.following ? (
          <span className={styles["followed"]}>{intl.formatMessage(followedText)}</span>
        ) : null}
      </span>
      <span className={styles["seats"]}>{shown}</span>
    </Link>
  );
}
