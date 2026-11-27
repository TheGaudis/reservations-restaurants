import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import { formatLongDate } from "@/intl/dates";

import styles from "@/features/staff/AddDayLinks.module.css";

const addText = defineMessage<{ restaurant: string }>({
  id: "staff.planning.addRestaurant",
  defaultMessage: "+ {restaurant}",
  description:
    "lien discret d'une date du planning de l'équipe : crée un jour de ce restaurant à cette date",
});
const addLabel = defineMessage<{ restaurant: string; date: string }>({
  id: "staff.planning.addRestaurant.label",
  defaultMessage: "Créer un jour {restaurant} le {date}",
  description:
    "nom accessible du lien « + restaurant » d'une date du planning de l'équipe (« Créer un jour Aristide le mardi 6 octobre 2026 »)",
});

interface AddDayLinksProps {
  date: IsoDate;
  /** The slugs of the restaurants to offer, in their order. */
  slugs: readonly string[];
  restaurants: readonly Restaurant[];
}

/** One quiet « + Aristide » per restaurant, each to « Nouveau jour » with the restaurant and the date chosen. */
export function AddDayLinks({ date, slugs, restaurants }: AddDayLinksProps) {
  const intl = useIntl();
  const nameOf = (slug: string) =>
    restaurants.find((restaurant) => restaurant.slug === slug)?.name ?? slug;
  return slugs.map((slug) => (
    <Link
      key={slug}
      to="/staff/open"
      search={{ restaurant: slug, date }}
      className={styles["addLink"]}
      data-accent={accentOf(slug)}
      aria-label={intl.formatMessage(addLabel, {
        restaurant: nameOf(slug),
        date: formatLongDate(date),
      })}
    >
      {intl.formatMessage(addText, { restaurant: nameOf(slug) })}
    </Link>
  ));
}
