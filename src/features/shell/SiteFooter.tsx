import { useMatches } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import styles from "@/features/shell/SiteFooter.module.css";

/** Foot of every page; on a page whose route shows live counts (`staticData.liveCounts`), a word about them. */
export function SiteFooter() {
  const liveCounts = useMatches({
    // A day that is not a date matches the route of a day, then is not found.
    select: (matches) =>
      matches.some((match) => match.staticData.liveCounts === true && match.status === "success"),
  });
  return (
    <footer className={styles["footer"]}>
      {liveCounts ? (
        <p className={styles["note"]}>
          <FormattedMessage
            id="shell.footer.note"
            defaultMessage="Les places restantes se mettent à jour en direct, sans recharger la page."
            description="pied de page des pages qui montrent des places ou des portions restantes : elles suivent les réservations en temps réel"
          />
        </p>
      ) : null}
      <p className={styles["signature"]}>
        <FormattedMessage
          id="shell.footer.signature"
          defaultMessage="Lycée professionnel Aristide Briand · Restaurants pédagogiques"
          description="signature du pied de page, entre deux traits aux trois couleurs du lycée"
        />
      </p>
    </footer>
  );
}
