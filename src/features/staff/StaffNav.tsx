import { Link } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import styles from "@/features/staff/StaffNav.module.css";

const navLabel = defineMessage({
  id: "staff.nav.label",
  defaultMessage: "Espace équipe",
  description: "nom accessible de la navigation de l'espace de l'équipe",
});

/** Navigation of the staff area, above each of its pages. `admin`: the pages only an admin can open. */
export function StaffNav({ admin }: { admin: boolean }) {
  const intl = useIntl();
  return (
    <nav aria-label={intl.formatMessage(navLabel)} className={styles["nav"]}>
      <span className={`kicker ${styles["kicker"]}`}>
        <FormattedMessage
          id="staff.nav.kicker"
          defaultMessage="Équipe"
          description="surtitre de la navigation de l'espace de l'équipe"
        />
      </span>
      <Link to="/staff" activeOptions={{ exact: true }} className={styles["link"]}>
        <FormattedMessage
          id="staff.nav.next"
          defaultMessage="Prochain service"
          description="lien de la navigation de l'équipe vers son accueil, le prochain service"
        />
      </Link>
      <Link to="/staff/planning" className={styles["link"]}>
        <FormattedMessage
          id="staff.nav.planning"
          defaultMessage="Planning"
          description="lien de la navigation de l'équipe vers le planning de tous les jours, en liste ou par mois"
        />
      </Link>
      <Link to="/staff/open" className={styles["link"]}>
        <FormattedMessage
          id="staff.nav.open"
          defaultMessage="Nouveau jour"
          description="lien de la navigation de l'équipe vers le formulaire qui crée un jour, en brouillon"
        />
      </Link>
      {admin ? (
        <>
          <Link to="/staff/users" className={styles["link"]}>
            <FormattedMessage
              id="staff.nav.users"
              defaultMessage="Comptes"
              description="lien de la navigation de l'équipe vers les comptes et leurs rôles, pour un administrateur"
            />
          </Link>
          <Link to="/staff/restaurants" className={styles["link"]}>
            <FormattedMessage
              id="staff.nav.restaurants"
              defaultMessage="Restaurants"
              description="lien de la navigation de l'équipe vers les textes et tarifs des restaurants, pour un administrateur"
            />
          </Link>
        </>
      ) : null}
    </nav>
  );
}
