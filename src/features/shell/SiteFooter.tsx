import { FormattedMessage } from "react-intl";

import styles from "@/features/shell/SiteFooter.module.css";

/** Foot of every page. */
export function SiteFooter() {
  return (
    <footer className={styles["footer"]}>
      <p className={styles["note"]}>
        <FormattedMessage
          id="shell.footer.note"
          defaultMessage="Les places restantes se mettent à jour en direct, sans recharger la page."
          description="pied de page : les jauges suivent les réservations en temps réel"
        />
      </p>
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
