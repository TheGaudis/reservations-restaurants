import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { hasRole, meQuery } from "@/features/session/me";
import { useSession } from "@/features/session/session-context";
import logoUrl from "@/features/shell/logo.png";
import { ButtonLink } from "@/ui/button/ButtonLink";

import styles from "@/features/shell/SiteHeader.module.css";

const logoAlt = defineMessage({
  id: "shell.logoAlt",
  defaultMessage: "Lycée Aristide Briand",
  description: "texte de remplacement du logo de l'en-tête",
});

const navLabel = defineMessage({
  id: "shell.nav.label",
  defaultMessage: "Navigation principale",
  description: "nom accessible de la navigation de l'en-tête",
});

/** Names of the restaurants once the backend has answered; a generic line until then. */
function Subtitle() {
  const intl = useIntl();
  const { data: restaurants } = useQuery(restaurantsQuery);
  if (restaurants === undefined || restaurants.length === 0) {
    return (
      <FormattedMessage
        id="shell.subtitle.generic"
        defaultMessage="Menu servi sur place ou plats à emporter, selon le jour"
        description="sous-titre de l'en-tête tant que les noms des restaurants ne sont pas connus"
      />
    );
  }
  return (
    <FormattedMessage
      id="shell.subtitle"
      defaultMessage="{names} · Menu servi sur place ou plats à emporter, selon le jour"
      description="sous-titre de l'en-tête : les noms des restaurants (« Aristide et Restaurant Pédagogique »), puis ce qu'ils servent"
      values={{
        names: intl.formatList(
          restaurants.map((restaurant) => restaurant.name),
          { type: "conjunction" },
        ),
      }}
    />
  );
}

/** The areas the signed-in account can open. */
function AccountNav() {
  const intl = useIntl();
  const { data: me } = useSuspenseQuery(meQuery);
  const session = useSession();
  return (
    <nav aria-label={intl.formatMessage(navLabel)} className={styles["nav"]}>
      {me !== null && hasRole(me.role, "staff") ? (
        <ButtonLink to="/staff" variant="ghost">
          <FormattedMessage
            id="shell.nav.staff"
            defaultMessage="Équipe"
            description="lien de l'en-tête vers l'espace de l'équipe, affiché aux comptes de l'équipe"
          />
        </ButtonLink>
      ) : null}
      {me === null ? (
        // While the stored session is being checked, the account is not known yet: no sign-in link to flash.
        session.loading ? null : (
          <ButtonLink to="/sign-in">
            <FormattedMessage
              id="shell.nav.signIn"
              defaultMessage="Se connecter"
              description="lien de l'en-tête vers la connexion, affiché aux visiteurs"
            />
          </ButtonLink>
        )
      ) : (
        <ButtonLink to="/me">
          <FormattedMessage
            id="shell.nav.me"
            defaultMessage="Mon compte"
            description="lien de l'en-tête vers les réservations et le profil du compte"
          />
        </ButtonLink>
      )}
    </nav>
  );
}

/**
 * Header card of every page: logo, school, name of the site (a link to the home page) and what the restaurants
 * serve, then the navigation of the account. The `<h1>` belongs to each page.
 */
export function SiteHeader() {
  const intl = useIntl();
  return (
    <header className={styles["header"]}>
      <div className={styles["brand"]}>
        <img
          className={styles["logo"]}
          src={logoUrl}
          width={161}
          height={144}
          alt={intl.formatMessage(logoAlt)}
        />
        <div className={styles["text"]}>
          <span className={`kicker ${styles["kicker"]}`}>
            <FormattedMessage
              id="shell.kicker"
              defaultMessage="Lycée professionnel Aristide Briand"
              description="surtitre de l'en-tête"
            />
          </span>
          <p className={styles["title"]}>
            <Link to="/">
              <FormattedMessage
                id="shell.brand"
                defaultMessage="Réservations des restaurants pédagogiques"
                description="nom du site dans l'en-tête, lien vers l'accueil"
              />
            </Link>
          </p>
          <p className={styles["subtitle"]}>
            <Subtitle />
          </p>
        </div>
      </div>
      <AccountNav />
    </header>
  );
}
