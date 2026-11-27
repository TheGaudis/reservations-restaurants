import { useSuspenseQuery } from "@tanstack/react-query";
import { defineMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { backToDayLabel, backToDayText } from "@/intl/common-messages";
import { formatLongDate, formatShortDate } from "@/intl/dates";
import { BackLink } from "@/ui/layout/BackLink";

const planningText = defineMessage({
  id: "staff.back.planning",
  defaultMessage: "Planning",
  description:
    "lien en haut de la page qui crée un jour, précédé d'une flèche : revient au planning de l'équipe",
});

interface DayBackLinkProps {
  restaurant: string;
  date: IsoDate;
}

/** At the top of a page under a day: the way back up to the day, which is the context of the page. */
export function DayBackLink({ restaurant: slug, date }: DayBackLinkProps) {
  const intl = useIntl();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  const names = { restaurant: restaurant === undefined ? slug : restaurant.name };
  return (
    <BackLink
      to="/staff/$restaurant/$date"
      params={{ restaurant: slug, date }}
      context
      aria-label={intl.formatMessage(backToDayLabel, { ...names, date: formatLongDate(date) })}
    >
      {intl.formatMessage(backToDayText, { ...names, date: formatShortDate(date) })}
    </BackLink>
  );
}

/** At the top of a page reached from the planning: the way back to it. */
export function PlanningBackLink() {
  const intl = useIntl();
  return <BackLink to="/staff">{intl.formatMessage(planningText)}</BackLink>;
}
