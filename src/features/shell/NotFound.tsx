import { Link } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { Page } from "@/ui/layout/Page";

/** Unknown address, restaurant or day. */
export function NotFound() {
  return (
    <Page
      title={
        <FormattedMessage
          id="notFound.title"
          defaultMessage="Page introuvable"
          description="titre de la page affichée pour une adresse inconnue"
        />
      }
    >
      <p>
        <Link to="/">
          <FormattedMessage
            id="notFound.home"
            defaultMessage="Revenir à l'accueil"
            description="lien de la page introuvable vers l'accueil"
          />
        </Link>
      </p>
    </Page>
  );
}
