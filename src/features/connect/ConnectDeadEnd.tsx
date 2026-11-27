import { FormattedMessage } from "react-intl";

import { ButtonLink } from "@/ui/button/ButtonLink";
import { Alert } from "@/ui/feedback/Alert";

/**
 * Why the consent page shows no request: `invalid` (no request in the address, an unknown or expired one, or a kind
 * the site does not offer), `answered` (approved or refused already), `framed` (shown inside another page).
 */
export type DeadEndReason = "invalid" | "answered" | "framed";

function Reason({ reason }: { reason: DeadEndReason }) {
  switch (reason) {
    case "answered": {
      return (
        <FormattedMessage
          id="connect.deadEnd.answered"
          defaultMessage="Cette demande a déjà reçu une réponse. Pour connecter l'agent de nouveau, recommencez depuis l'agent."
          description="page d'autorisation d'un agent IA, quand la demande a déjà été acceptée ou refusée"
        />
      );
    }
    case "framed": {
      return (
        <FormattedMessage
          id="connect.deadEnd.framed"
          defaultMessage="Cette page ne peut pas s'afficher à l'intérieur d'une autre. Ouvrez le lien de votre agent directement dans le navigateur."
          description="page d'autorisation d'un agent IA, quand elle est affichée dans un cadre d'une autre page"
        />
      );
    }
    default: {
      return (
        <FormattedMessage
          id="connect.deadEnd.invalid"
          defaultMessage="Cette demande de connexion n'existe pas ou a expiré. Recommencez depuis votre agent."
          description="page d'autorisation d'un agent IA, quand le lien ne mène à aucune demande en attente"
        />
      );
    }
  }
}

/** The consent page without a request to answer: why, and the way home. Framed, no link: the page stays still. */
export function ConnectDeadEnd({ reason }: { reason: DeadEndReason }) {
  return (
    <Alert
      tone="warning"
      action={
        reason === "framed" ? null : (
          <ButtonLink to="/">
            <FormattedMessage
              id="connect.deadEnd.home"
              defaultMessage="Revenir à l'accueil"
              description="page d'autorisation d'un agent IA sans demande à traiter : lien vers l'accueil"
            />
          </ButtonLink>
        )
      }
    >
      <Reason reason={reason} />
    </Alert>
  );
}
