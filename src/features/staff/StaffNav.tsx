import { Link, useMatchRoute } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import styles from "@/features/staff/StaffNav.module.css";

const navLabel = defineMessage({
  id: "staff.nav.label",
  defaultMessage: "Espace équipe",
  description:
    "nom accessible de la navigation de l'espace de l'équipe, montrée aux administrateurs",
});

/**
 * The tabs of the staff area, for an admin: the planning, and the pages only an admin opens. « Planning » stays the
 * current tab under every day and on the page that creates one: they are reached from the planning.
 */
export function StaffNav() {
  const intl = useIntl();
  const matchRoute = useMatchRoute();
  const elsewhere =
    matchRoute({ to: "/staff/users" }) !== false ||
    matchRoute({ to: "/staff/restaurants" }) !== false;
  return (
    <nav aria-label={intl.formatMessage(navLabel)} className={styles["nav"]}>
      <Link
        to="/staff"
        activeOptions={{ exact: true, includeSearch: false }}
        aria-current={elsewhere ? undefined : "page"}
        className={styles["link"]}
      >
        <FormattedMessage
          id="staff.nav.planning"
          defaultMessage="Planning"
          description="onglet de l'équipe vers le planning de tous les jours, en liste ou par mois"
        />
      </Link>
      <Link to="/staff/users" className={styles["link"]}>
        <FormattedMessage
          id="staff.nav.users"
          defaultMessage="Comptes"
          description="onglet de l'équipe vers les comptes et leurs rôles, pour un administrateur"
        />
      </Link>
      <Link to="/staff/restaurants" className={styles["link"]}>
        <FormattedMessage
          id="staff.nav.restaurants"
          defaultMessage="Restaurants"
          description="onglet de l'équipe vers les textes et tarifs des restaurants, pour un administrateur"
        />
      </Link>
    </nav>
  );
}
