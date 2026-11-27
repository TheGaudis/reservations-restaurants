import { defineMessage, useIntl } from "react-intl";

import type { Restaurant } from "@/features/restaurants/restaurant-query";
import type { DayFilters } from "@/features/staff/next-service";
import { SegmentedLinks, SegmentLink } from "@/ui/toggle/SegmentedLinks";

import styles from "@/features/staff/DayFilterBar.module.css";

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
  return (
    <div className={styles["filters"]}>
      <SegmentedLinks
        aria-label={intl.formatMessage(whichLabel)}
        size="small"
        className={styles["filter"]}
      >
        <FilterLink current={filters.days === "mine"} next={{ days: "mine" }}>
          {intl.formatMessage(mineText)}
        </FilterLink>
        <FilterLink current={filters.days === undefined} next={{ days: undefined }}>
          {intl.formatMessage(allDaysText)}
        </FilterLink>
      </SegmentedLinks>
      <SegmentedLinks
        aria-label={intl.formatMessage(restaurantLabel)}
        size="small"
        className={styles["filter"]}
      >
        <FilterLink current={filters.at === undefined} next={{ at: undefined }}>
          {intl.formatMessage(allRestaurantsText)}
        </FilterLink>
        {restaurants.map((restaurant) => (
          <FilterLink
            key={restaurant.slug}
            current={filters.at === restaurant.slug}
            next={{ at: restaurant.slug }}
          >
            {restaurant.name}
          </FilterLink>
        ))}
      </SegmentedLinks>
    </div>
  );
}

interface FilterLinkProps {
  current: boolean;
  /** What the link changes in the filters; the rest of the URL stays. */
  next: DayFilters;
  children: string;
}

function FilterLink({ current, next, children }: FilterLinkProps) {
  return (
    <SegmentLink
      to="."
      search={(previous) => ({ ...previous, ...next })}
      replace
      resetScroll={false}
      current={current}
    >
      {children}
    </SegmentLink>
  );
}
