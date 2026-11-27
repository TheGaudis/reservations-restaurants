import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import logoUrl from "@/features/shell/logo.svg";

import styles from "@/features/shell/BrandCard.module.css";

const logoAlt = defineMessage({
  id: "shell.logoAlt",
  defaultMessage: "Lycée Aristide Briand",
  description: "texte de remplacement du logo de la carte de présentation",
});

/**
 * What the site is, for someone who arrives without an account: logo, school, name of the site, then each
 * restaurant in its colour with the words an admin wrote about it. `restaurants`: in the order the page lists them.
 */
export function BrandCard({
  restaurants,
}: {
  restaurants: readonly Pick<Restaurant, "slug" | "name" | "description">[];
}) {
  const intl = useIntl();
  return (
    <div className={styles["card"]}>
      <img
        className={styles["logo"]}
        src={logoUrl}
        width={396}
        height={276}
        alt={intl.formatMessage(logoAlt)}
      />
      <div className={styles["text"]}>
        <span className={`kicker ${styles["kicker"]}`}>
          <FormattedMessage
            id="shell.kicker"
            defaultMessage="Lycée professionnel Aristide Briand"
            description="surtitre de la carte de présentation"
          />
        </span>
        <p className={styles["title"]}>
          <FormattedMessage
            id="shell.brand"
            defaultMessage="Réservations des restaurants pédagogiques"
            description="nom du site dans la carte de présentation de l'accueil"
          />
        </p>
      </div>
      <ul className={styles["restaurants"]}>
        {restaurants.map((restaurant) => (
          <li
            key={restaurant.slug}
            className={styles["restaurant"]}
            data-accent={accentOf(restaurant.slug)}
          >
            <strong className={styles["name"]}>{restaurant.name}</strong> {restaurant.description}
          </li>
        ))}
      </ul>
    </div>
  );
}
