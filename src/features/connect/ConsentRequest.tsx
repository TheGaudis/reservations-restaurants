import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { AuthRequest } from "@/features/connect/connect-query";
import { scopeLabel } from "@/features/connect/scope-messages";
import { scopeView, type ScopeView } from "@/features/connect/scopes";
import type { Me } from "@/features/session/me";
import { Button } from "@/ui/button/Button";
import { Alert, Note } from "@/ui/feedback/Alert";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/connect/ConsentRequest.module.css";

const unnamedClient = defineMessage({
  id: "connect.client.unnamed",
  defaultMessage: "Agent sans nom",
  description:
    "page d'autorisation d'un agent IA : à la place de son nom, quand il n'en déclare aucun",
});
const accountText = defineMessage<{ name: string; email: string }>({
  id: "connect.account.value",
  defaultMessage: "{name} ({email})",
  description:
    "page d'autorisation d'un agent IA : le compte qui sera connecté, son nom puis son adresse",
});

/** The host an agent's answer goes to: what the person can check against the agent they use. */
function redirectHost(redirectUri: string | undefined): string | null {
  if (redirectUri === undefined) return null;
  try {
    return new URL(redirectUri).host;
  } catch {
    return null;
  }
}

interface ConsentRequestProps {
  request: AuthRequest;
  me: Me;
  /** The answer being sent: `true` approve, `false` deny, `null` none. */
  deciding: boolean | null;
  /** The last answer was refused by the server. */
  failed: boolean;
  onDecide: (approve: boolean) => void;
}

/**
 * What an agent asks of the account, and the two answers. The name is the agent's own word for itself, so it is
 * labelled unverified; the host it returns to is what the person can check. Each scope is written by the app from its
 * name; one the account's role does not allow is shown as not available rather than granted.
 */
export function ConsentRequest({ request, me, deciding, failed, onDecide }: ConsentRequestProps) {
  const intl = useIntl();
  const host = redirectHost(request.redirectUri);
  const scopes = request.scopes.map((scope) => scopeView(scope.name, me.role));
  return (
    <div className={styles["consent"]}>
      <p className={styles["lead"]}>
        <FormattedMessage
          id="connect.lead"
          defaultMessage="Un agent IA demande à accéder à votre compte. N'acceptez que si vous venez de lancer cette connexion depuis cet agent."
          description="page d'autorisation d'un agent IA : première phrase, au-dessus de ce qu'il demande"
        />
      </p>
      <dl className={styles["facts"]}>
        <div className={styles["fact"]}>
          <dt>
            <FormattedMessage
              id="connect.client.label"
              defaultMessage="Agent"
              description="page d'autorisation d'un agent IA : libellé du nom de l'agent"
            />
          </dt>
          <dd>
            <b className={styles["client"]}>
              {request.clientName ?? intl.formatMessage(unnamedClient)}
            </b>
            <span className={styles["hint"]}>
              <FormattedMessage
                id="connect.client.unverified"
                defaultMessage="Nom donné par l'agent lui-même, non vérifié."
                description="page d'autorisation d'un agent IA : sous son nom, qui n'est pas vérifié par le site"
              />
            </span>
          </dd>
        </div>
        {host === null ? null : (
          <div className={styles["fact"]}>
            <dt>
              <FormattedMessage
                id="connect.redirect.label"
                defaultMessage="Réponse envoyée à"
                description="page d'autorisation d'un agent IA : libellé de l'adresse (nom de domaine) où la réponse est envoyée"
              />
            </dt>
            <dd>
              <span className={styles["host"]}>{host}</span>
            </dd>
          </div>
        )}
        <div className={styles["fact"]}>
          <dt>
            <FormattedMessage
              id="connect.account.label"
              defaultMessage="Votre compte"
              description="page d'autorisation d'un agent IA : libellé du compte qui sera connecté"
            />
          </dt>
          <dd>
            {me.name === ""
              ? me.email
              : intl.formatMessage(accountText, { name: me.name, email: me.email })}
          </dd>
        </div>
      </dl>
      <section className={styles["scopes"]} aria-labelledby="connect-scopes-title">
        <h2 id="connect-scopes-title" className={styles["heading"]}>
          <FormattedMessage
            id="connect.scopes.title"
            defaultMessage="Ce qu'il demande"
            description="page d'autorisation d'un agent IA : titre de la liste de ce que l'agent demande à pouvoir faire"
          />
        </h2>
        <ul className={styles["list"]}>
          {scopes.map((scope) => (
            <ScopeRow key={scope.name} scope={scope} label={scopeLabel(intl, scope.name)} />
          ))}
        </ul>
      </section>
      {failed ? (
        <Alert live="alert">
          <FormattedMessage
            id="connect.error"
            defaultMessage="La réponse n'a pas pu être envoyée. La demande a peut-être expiré : recommencez depuis votre agent."
            description="page d'autorisation d'un agent IA : quand le serveur refuse la réponse"
          />
        </Alert>
      ) : null}
      <Actions>
        <Button
          variant="primary"
          busy={deciding === true}
          disabled={deciding === false}
          onClick={() => {
            onDecide(true);
          }}
        >
          <FormattedMessage
            id="connect.approve"
            defaultMessage="Autoriser"
            description="page d'autorisation d'un agent IA : bouton qui l'autorise"
          />
        </Button>
        <Button
          busy={deciding === false}
          disabled={deciding === true}
          onClick={() => {
            onDecide(false);
          }}
        >
          <FormattedMessage
            id="connect.deny"
            defaultMessage="Refuser"
            description="page d'autorisation d'un agent IA : bouton qui refuse"
          />
        </Button>
      </Actions>
      <p className={styles["hint"]}>
        <FormattedMessage
          id="connect.revoke.hint"
          defaultMessage="Vous pourrez le déconnecter à tout moment depuis la page de votre compte."
          description="page d'autorisation d'un agent IA : sous les boutons"
        />
      </p>
    </div>
  );
}

function ScopeRow({ scope, label }: { scope: ScopeView; label: string }) {
  return (
    <li className={styles["scope"]} data-unavailable={scope.available ? undefined : ""}>
      <span className={styles["label"]}>{label}</span>
      {scope.available ? null : (
        <span className={styles["hint"]}>
          <FormattedMessage
            id="connect.scope.unavailable"
            defaultMessage="Non disponible pour votre compte : ne donne rien à l'agent."
            description="page d'autorisation d'un agent IA : sous une autorisation que le rôle du compte ne permet pas"
          />
        </span>
      )}
      {scope.available && scope.writes ? (
        <Note tone="warning">
          <FormattedMessage
            id="connect.scope.writes"
            defaultMessage="L'agent pourra modifier des données en votre nom."
            description="page d'autorisation d'un agent IA : avertissement sous une autorisation d'écriture"
          />
        </Note>
      ) : null}
    </li>
  );
}
