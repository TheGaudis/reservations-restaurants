import { useNavigate } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import type { Restaurant } from "@/features/restaurants/restaurant-query";
import type { DayFilters } from "@/features/staff/next-service";
import { ViewToggle } from "@/ui/toggle/ViewToggle";

import styles from "@/features/staff/DayFilterBar.module.css";

const ALL = "all";
const MINE = "mine";

const whichLabel = defineMessage({
  id: "staff.days.filter.which",
  defaultMessage: "Jours affichés",
  description:
    "nom accessible du choix entre les jours suivis et tous les jours, au-dessus du planning de l'équipe",
});
const mineText = defineMessage({
  id: "staff.days.filter.mine",
  defaultMessage: "Mes jours",
  description: "filtre du planning de l'équipe : seulement les jours que l'on suit",
});
const allDaysText = defineMessage({
  id: "staff.days.filter.all",
  defaultMessage: "Tous",
  description: "filtre du planning de l'équipe : tous les jours, suivis ou non",
});
const restaurantLabel = defineMessage({
  id: "staff.days.filter.restaurant",
  defaultMessage: "Restaurant",
  description: "nom accessible du choix du restaurant, au-dessus du planning de l'équipe",
});
const allRestaurantsText = defineMessage({
  id: "staff.days.filter.restaurant.all",
  defaultMessage: "Tous",
  description: "filtre du planning de l'équipe : les deux restaurants",
});

interface DayFilterBarProps {
  restaurants: readonly Restaurant[];
  /** From the URL, with a known restaurant only. */
  filters: DayFilters;
}

/** The two filters of the planning, kept in the URL: the days one follows or all, and the restaurant. */
export function DayFilterBar({ restaurants, filters }: DayFilterBarProps) {
  const intl = useIntl();
  const navigate = useNavigate();
  const change = (next: DayFilters) => {
    void navigate({
      to: ".",
      search: (previous) => ({ ...previous, ...next }),
      replace: true,
      resetScroll: false,
    });
  };
  return (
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
  );
}
