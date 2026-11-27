import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { formatLongDate, formatShortDate } from "@/intl/dates";
import { ChevronPrevIcon } from "@/ui/icons";

import styles from "@/features/staff/StaffBackLink.module.css";

const dayText = defineMessage<{ date: string; restaurant: string }>({
  id: "staff.back.day",
  defaultMessage: "{date} · {restaurant}",
  description:
    "lien en haut d'une page sous un jour côté équipe (modifier, annuler, ajouter, imprimer…), précédé d'une flèche : revient à la page du jour (« mar. 6 oct. · Aristide »)",
});
const dayLabel = defineMessage<{ date: string; restaurant: string }>({
  id: "staff.back.day.label",
  defaultMessage: "Retour au {date}, {restaurant}",
  description:
    "nom accessible du lien qui revient à la page d'un jour côté équipe (« Retour au mardi 6 octobre 2026, Aristide »)",
});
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

/** At the top of a page under a day: the way back up to the day. */
export function DayBackLink({ restaurant: slug, date }: DayBackLinkProps) {
  const intl = useIntl();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  const names = { restaurant: restaurant === undefined ? slug : restaurant.name };
  return (
    <Link
      to="/staff/$restaurant/$date"
      params={{ restaurant: slug, date }}
      className={styles["back"]}
      aria-label={intl.formatMessage(dayLabel, { ...names, date: formatLongDate(date) })}
    >
      <ChevronPrevIcon />
      <span className={styles["text"]}>
        {intl.formatMessage(dayText, { ...names, date: formatShortDate(date) })}
      </span>
    </Link>
  );
}

/** At the top of a page reached from the planning: the way back to it. */
export function PlanningBackLink() {
  const intl = useIntl();
  return (
    <Link to="/staff" className={styles["back"]}>
      <ChevronPrevIcon />
      {intl.formatMessage(planningText)}
    </Link>
  );
}
