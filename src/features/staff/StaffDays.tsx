import { Link, useNavigate } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import type { Restaurant } from "@/features/restaurants/restaurant-query";
import { filterDays, type DayFilters } from "@/features/staff/next-service";
import { ServiceStrip } from "@/features/staff/ServiceStrip";
import type { StaffListDay } from "@/features/staff/staff-service-query";
import { ViewToggle } from "@/ui/toggle/ViewToggle";

import styles from "@/features/staff/StaffDays.module.css";

const ALL = "all";
const MINE = "mine";

const whichLabel = defineMessage({
  id: "staff.days.filter.which",
  defaultMessage: "Jours affichés",
  description:
    "nom accessible du choix entre les jours suivis et tous les jours, au-dessus de la bande des jours",
});
const mineText = defineMessage({
  id: "staff.days.filter.mine",
  defaultMessage: "Mes jours",
  description: "filtre de la bande des jours côté équipe : seulement les jours que l'on suit",
});
const allDaysText = defineMessage({
  id: "staff.days.filter.all",
  defaultMessage: "Tous",
  description: "filtre de la bande des jours côté équipe : tous les jours, suivis ou non",
});
const restaurantLabel = defineMessage({
  id: "staff.days.filter.restaurant",
  defaultMessage: "Restaurant",
  description: "nom accessible du choix du restaurant, au-dessus de la bande des jours côté équipe",
});
const allRestaurantsText = defineMessage({
  id: "staff.days.filter.restaurant.all",
  defaultMessage: "Tous",
  description: "filtre de la bande des jours côté équipe : les deux restaurants",
});
const noneMine = defineMessage({
  id: "staff.days.empty.mine",
  defaultMessage: "Aucun jour suivi à venir.",
  description: "bande des jours côté équipe filtrée sur « Mes jours », vide",
});
const noneHere = defineMessage({
  id: "staff.days.empty.restaurant",
  defaultMessage: "Aucun jour à venir dans ce restaurant.",
  description: "bande des jours côté équipe filtrée sur un restaurant, vide",
});
const showAll = defineMessage({
  id: "staff.days.empty.showAll",
  defaultMessage: "Voir tous les jours",
  description: "lien qui retire les filtres de la bande des jours côté équipe",
});

interface StaffDaysProps {
  /** Every day from today on, drafts included, in date order: the filters apply here. */
  days: readonly StaffListDay[];
  restaurants: readonly Restaurant[];
  /** From the URL, with a known restaurant only. */
  filters: DayFilters;
  /** The service the page shows, marked in the strip. */
  current?: StaffListDay["id"] | undefined;
}

/**
 * The days of the staff area as a strip, under two filters kept in the URL: the days one follows or all of them,
 * and the restaurant. Says so when the filters leave nothing.
 */
export function StaffDays({ days, restaurants, filters, current }: StaffDaysProps) {
  const intl = useIntl();
  const navigate = useNavigate();
  const shown = filterDays(days, filters);
  const filtered = filters.days !== undefined || filters.at !== undefined;
  if (days.length === 0 && !filtered) return null;
  const change = (next: DayFilters) => {
    void navigate({
      to: ".",
      search: (previous) => ({ ...previous, ...next }),
      replace: true,
      resetScroll: false,
    });
  };
  return (
    <div className={styles["days"]}>
      <div className={styles["filters"]}>
        <ViewToggle
          aria-label={intl.formatMessage(whichLabel)}
          size="small"
          className={styles["filter"]}
          items={[
            { value: MINE, label: intl.formatMessage(mineText) },
            { value: ALL, label: intl.formatMessage(allDaysText) },
          ]}
          value={filters.days ?? ALL}
          onValueChange={(next) => {
            change({ days: next === MINE ? MINE : undefined });
          }}
        />
        <ViewToggle
          aria-label={intl.formatMessage(restaurantLabel)}
          size="small"
          className={styles["filter"]}
          items={[
            { value: ALL, label: intl.formatMessage(allRestaurantsText) },
            ...restaurants.map((restaurant) => ({
              value: restaurant.slug,
              label: restaurant.name,
            })),
          ]}
          value={filters.at ?? ALL}
          onValueChange={(next) => {
            change({ at: next === ALL ? undefined : next });
          }}
        />
      </div>
      {shown.length === 0 ? (
        <p className={styles["empty"]}>
          <span>{intl.formatMessage(filters.days === MINE ? noneMine : noneHere)}</span>
          <Link to="." search={{ days: undefined, at: undefined }} className={styles["reset"]}>
            {intl.formatMessage(showAll)}
          </Link>
        </p>
      ) : (
        <ServiceStrip services={shown} restaurants={restaurants} current={current} />
      )}
    </div>
  );
}
