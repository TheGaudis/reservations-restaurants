import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { hasRole, meQuery } from "@/features/session/me";
import { useSession } from "@/features/session/session-context";
import markUrl from "@/features/shell/logo-mark.svg";

import styles from "@/features/shell/SiteHeader.module.css";

const homeLabel = defineMessage({
  id: "shell.home.label",
  defaultMessage: "Restaurants pédagogiques, accueil",
  description:
    "nom accessible du logo et du nom du site dans la barre du haut, lien vers l'accueil",
});

const navLabel = defineMessage({
  id: "shell.nav.label",
  defaultMessage: "Navigation principale",
  description: "nom accessible de la navigation de l'en-tête",
});

/** The areas the signed-in account can open. */
function AccountNav() {
  const intl = useIntl();
  const { data: me } = useSuspenseQuery(meQuery);
  const session = useSession();
  return (
    <nav aria-label={intl.formatMessage(navLabel)} className={styles["nav"]}>
      {me !== null && hasRole(me.role, "staff") ? (
        <Link to="/staff" className={styles["link"]}>
          <FormattedMessage
            id="shell.nav.staff"
            defaultMessage="Équipe"
            description="lien de l'en-tête vers l'espace de l'équipe, affiché aux comptes de l'équipe"
          />
        </Link>
      ) : null}
      {me === null ? (
        // While the stored session is being checked, the account is not known yet: no sign-in link to flash.
        session.loading ? null : (
          <Link to="/sign-in" className={styles["link"]} data-kind="account">
            <FormattedMessage
              id="shell.nav.signIn"
              defaultMessage="Se connecter"
              description="lien de l'en-tête vers la connexion, affiché aux visiteurs"
            />
          </Link>
        )
      ) : (
        <Link to="/me" className={styles["link"]} data-kind="account">
          <FormattedMessage
            id="shell.nav.me"
            defaultMessage="Mon compte"
            description="lien de l'en-tête vers les réservations et le profil du compte"
          />
        </Link>
      )}
    </nav>
  );
}

/**
 * Top bar of every page: the three-colour stripe, then the logo and the short name of the site as one link to the
 * home page, and the navigation of the account. The `<h1>` belongs to each page.
 */
export function SiteHeader() {
  const intl = useIntl();
  return (
    <header className={styles["header"]}>
      <div className={styles["stripe"]} aria-hidden="true" />
      <div className={styles["bar"]}>
        <Link to="/" className={styles["brand"]} aria-label={intl.formatMessage(homeLabel)}>
          <img className={styles["logo"]} src={markUrl} width={172} height={172} alt="" />
          <span className={styles["name"]}>
            <FormattedMessage
              id="shell.name"
              defaultMessage="Restaurants pédagogiques"
              description="nom court du site dans la barre du haut"
            />
          </span>
        </Link>
        <AccountNav />
      </div>
    </header>
  );
}
