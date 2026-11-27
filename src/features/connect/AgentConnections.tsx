import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { parisDate } from "@/domain/paris";
import type { Connection } from "@/features/connect/connect-query";
import { scopeLabel } from "@/features/connect/scope-messages";
import { formatLongDate } from "@/intl/dates";
import { ConfirmButton } from "@/ui/button/ConfirmButton";

import styles from "@/features/connect/AgentConnections.module.css";

const datesText = defineMessage<{ connected: string; used: string }>({
  id: "me.agents.dates",
  defaultMessage: "Connecté le {connected} · dernière utilisation le {used}",
  description:
    "page du compte, sous un agent IA connecté ; {connected}, {used} : « jeudi 1er octobre 2026 »",
});
const neverUsedText = defineMessage<{ connected: string }>({
  id: "me.agents.dates.unused",
  defaultMessage: "Connecté le {connected} · pas encore utilisé",
  description:
    "page du compte, sous un agent IA connecté qui n'a encore rien fait ; {connected} : « jeudi 1er octobre 2026 »",
});
const revokeDetail = defineMessage<{ name: string }>({
  id: "me.agents.revoke.detail",
  defaultMessage: "Déconnecter {name} : il n'aura plus accès à votre compte",
  description:
    "page du compte : nom du bouton « Déconnecter » armé d'un agent IA ; {name} : son nom",
});

interface AgentConnectionsProps {
  connections: readonly Connection[];
  /** The address of the MCP server, to give an agent. */
  endpoint: string;
  /** The connection being removed. */
  revoking: Connection["id"] | null;
  onRevoke: (connection: Connection) => void;
}

/**
 * The account's connected agents: the address to give one, then each with what it may do, since when, and a
 * two-click « Déconnecter ».
 */
export function AgentConnections({
  connections,
  endpoint,
  revoking,
  onRevoke,
}: AgentConnectionsProps) {
  const intl = useIntl();
  return (
    <>
      <p className={styles["text"]}>
        <FormattedMessage
          id="me.agents.intro"
          defaultMessage="Un assistant IA (Claude, ChatGPT…) peut consulter ou faire vos réservations si vous lui donnez cette adresse de serveur MCP ; il vous demandera ensuite votre accord sur ce site."
          description="page du compte : phrase qui explique à quoi sert l'adresse du serveur MCP, affichée juste dessous"
        />
      </p>
      <code className={styles["endpoint"]}>{endpoint}</code>
      {connections.length === 0 ? (
        <p className={styles["empty"]}>
          <FormattedMessage
            id="me.agents.empty"
            defaultMessage="Aucun agent n'est connecté à votre compte."
            description="page du compte : liste des agents IA connectés, quand il n'y en a aucun"
          />
        </p>
      ) : (
        <ul className={styles["list"]}>
          {connections.map((connection) => (
            <li key={connection.id} className={styles["row"]}>
              <div className={styles["what"]}>
                <b className={styles["name"]}>{connection.name}</b>
                <ul className={styles["scopes"]}>
                  {connection.scopes.map((scope) => (
                    <li key={scope}>{scopeLabel(intl, scope)}</li>
                  ))}
                </ul>
                <p className={styles["dates"]}>
                  {connection.lastUsedAt === undefined
                    ? intl.formatMessage(neverUsedText, {
                        connected: formatLongDate(parisDate(connection.createdAt)),
                      })
                    : intl.formatMessage(datesText, {
                        connected: formatLongDate(parisDate(connection.createdAt)),
                        used: formatLongDate(parisDate(connection.lastUsedAt)),
                      })}
                </p>
              </div>
              <div className={styles["action"]}>
                <ConfirmButton
                  detail={intl.formatMessage(revokeDetail, { name: connection.name })}
                  busy={revoking === connection.id}
                  onConfirm={() => {
                    onRevoke(connection);
                  }}
                >
                  <FormattedMessage
                    id="me.agents.revoke"
                    defaultMessage="Déconnecter"
                    description="page du compte : bouton qui retire l'accès d'un agent IA connecté"
                  />
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
