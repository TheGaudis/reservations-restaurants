import { FormattedMessage } from "react-intl";

import { ButtonLink } from "@/ui/button/ButtonLink";
import { Alert } from "@/ui/feedback/Alert";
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
      <Alert
        tone="warning"
        action={
          <ButtonLink to="/">
            <FormattedMessage
              id="notFound.home"
              defaultMessage="Revenir à l'accueil"
              description="lien de la page introuvable vers l'accueil"
            />
          </ButtonLink>
        }
      >
        <FormattedMessage
          id="notFound.text"
          defaultMessage="Cette adresse ne correspond à aucune page du site."
          description="message de la page affichée pour une adresse inconnue"
        />
      </Alert>
    </Page>
  );
}
