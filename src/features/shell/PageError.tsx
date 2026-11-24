import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { Button } from "@/ui/button/Button";
import { Alert } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

/** What a route shows when its loader or one of its queries failed. */
export function PageError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  const queries = useQueryErrorResetBoundary();
  return (
    <Page
      title={
        <FormattedMessage
          id="shell.error.title"
          defaultMessage="Page indisponible"
          description="titre de la page affichée quand le chargement a échoué"
        />
      }
    >
      <Alert
        live="alert"
        action={
          <Button
            variant="neutral"
            onClick={() => {
              queries.reset();
              reset();
              void router.invalidate();
            }}
          >
            <FormattedMessage
              id="shell.error.retry"
              defaultMessage="Réessayer"
              description="bouton qui relance le chargement d'une page en échec"
            />
          </Button>
        }
      >
        <FormattedMessage
          id="shell.error.text"
          defaultMessage="Le chargement a échoué. Vérifiez votre connexion, puis réessayez."
          description="message de la page affichée quand le chargement a échoué"
        />
      </Alert>
    </Page>
  );
}
