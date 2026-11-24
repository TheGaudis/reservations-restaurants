import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { hasRole, meQuery } from "@/features/session/me";
import { useSession } from "@/features/session/session-context";

import styles from "@/features/shell/SiteHeader.module.css";

const navLabel = defineMessage({
  id: "shell.nav.label",
  defaultMessage: "Navigation principale",
  description: "nom accessible de la navigation de l'en-tête",
});

/** Top bar of every page: the site name, then the areas the signed-in account can open. */
export function SiteHeader() {
  const intl = useIntl();
  const { data: me } = useSuspenseQuery(meQuery);
  const session = useSession();
  return (
    <header className={styles["header"]}>
      <div className={styles["inner"]}>
        <Link to="/" className={styles["brand"]}>
          <FormattedMessage
            id="shell.brand"
            defaultMessage="Réservations"
            description="nom du site dans l'en-tête, lien vers l'accueil"
          />
        </Link>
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
              <Link to="/sign-in" className={styles["link"]}>
                <FormattedMessage
                  id="shell.nav.signIn"
                  defaultMessage="Se connecter"
                  description="lien de l'en-tête vers la connexion, affiché aux visiteurs"
                />
              </Link>
            )
          ) : (
            <Link to="/me" className={styles["link"]}>
              <FormattedMessage
                id="shell.nav.me"
                defaultMessage="Mon compte"
                description="lien de l'en-tête vers les réservations et le profil du compte"
              />
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
