import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import logoUrl from "@/features/shell/logo.svg";

import styles from "@/features/shell/BrandCard.module.css";

const logoAlt = defineMessage({
  id: "shell.logoAlt",
  defaultMessage: "Lycée Aristide Briand",
  description: "texte de remplacement du logo de la carte de présentation",
});

const subtitle = defineMessage<{ names: string }>({
  id: "shell.subtitle",
  defaultMessage: "{names} · Menu servi sur place ou plats à emporter, selon le jour",
  description:
    "sous-titre de la carte de présentation : les noms des restaurants (« Aristide et Restaurant Pédagogique »), puis ce qu'ils servent",
});

/**
 * What the site is, for someone who arrives without an account: logo, school, name of the site and what the
 * restaurants serve. `restaurantNames`: in the order the page lists them.
 */
export function BrandCard({ restaurantNames }: { restaurantNames: readonly string[] }) {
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
        <p className={styles["subtitle"]}>
          {intl.formatMessage(subtitle, {
            names: intl.formatList(restaurantNames, { type: "conjunction" }),
          })}
        </p>
      </div>
    </div>
  );
}
