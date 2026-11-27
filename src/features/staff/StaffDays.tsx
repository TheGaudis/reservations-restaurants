import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import { stripDates, type PlanningView } from "@/features/staff/browse";
import { DayFilterBar } from "@/features/staff/DayFilterBar";
import type { DayFilters } from "@/features/staff/next-service";
import { ServiceStrip } from "@/features/staff/ServiceStrip";
import type { StaffListDay } from "@/features/staff/staff-service-query";

import styles from "@/features/staff/StaffDays.module.css";

const noneMine = defineMessage({
  id: "staff.days.empty.mine",
  defaultMessage: "Aucun jour suivi sur ces quatre semaines.",
  description:
    "bande des jours côté équipe filtrée sur « Mes jours », vide : elle couvre la semaine d'avant, celle du jour et les deux suivantes",
});
const noneHere = defineMessage({
  id: "staff.days.empty.restaurant",
  defaultMessage: "Aucun jour de ce restaurant sur ces quatre semaines.",
  description:
    "bande des jours côté équipe filtrée sur un restaurant, vide : elle couvre la semaine d'avant, celle du jour et les deux suivantes",
});
const showAll = defineMessage({
  id: "staff.days.empty.showAll",
  defaultMessage: "Voir tous les jours",
  description: "lien qui retire les filtres de la bande des jours côté équipe",
});

interface StaffDaysProps {
  /** Every day of the strip's four weeks, drafts included, in date order: the filters apply here. */
  days: readonly StaffListDay[];
  restaurants: readonly Restaurant[];
  /** From the URL, with a known restaurant only. */
  filters: DayFilters;
  /** The date the page shows. */
  date: IsoDate;
  /** The service the page shows: marked in the strip, and kept there whatever the filters. */
  current: StaffListDay["id"] | undefined;
  today: IsoDate;
  /** The view of the planning the strip leads to. */
  view: PlanningView;
}

/**
 * The days around a day page as a strip, under two filters kept in the URL: the days one follows or all of them, and
 * the restaurant. Says so when the filters leave nothing.
 */
export function StaffDays({
  days,
  restaurants,
  filters,
  date,
  current,
  today,
  view,
}: StaffDaysProps) {
  const intl = useIntl();
  const dates = stripDates(
    days,
    filters,
    current,
    restaurants.map((restaurant) => restaurant.slug),
  );
  const filtered = filters.days !== undefined || filters.at !== undefined;
  return (
    <div className={styles["days"]}>
      <DayFilterBar restaurants={restaurants} filters={filters} />
      <ServiceStrip
        dates={dates}
        restaurants={restaurants}
        date={date}
        current={current}
        today={today}
        view={view}
      />
      {dates.length === 0 && filtered ? (
        <p className={styles["empty"]}>
          <span>{intl.formatMessage(filters.days === "mine" ? noneMine : noneHere)}</span>
          <Link to="." search={{ days: undefined, at: undefined }} className={styles["reset"]}>
            {intl.formatMessage(showAll)}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
