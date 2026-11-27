import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { CopySource } from "@/features/staff/staff-service-query";
import { formatLongDate } from "@/intl/dates";
import { formatList } from "@/intl/lists";
import { Button } from "@/ui/button/Button";

import styles from "@/features/staff/CopyItemsList.module.css";

const copyLabel = defineMessage<{ date: string }>({
  id: "staff.items.copy.pick.label",
  defaultMessage: "Reprendre les plats du {date}",
  description:
    "nom accessible du bouton « Reprendre » d'un jour précédent, sur la page qui reprend ses plats (« Reprendre les plats du mardi 6 octobre 2026 »)",
});
const draftText = defineMessage({
  id: "staff.items.copy.draft",
  defaultMessage: "Brouillon",
  description: "marque d'un jour précédent encore en brouillon, sur la page qui reprend ses plats",
});
const cancelledText = defineMessage({
  id: "staff.items.copy.cancelled",
  defaultMessage: "Annulé",
  description: "marque d'un jour précédent annulé, sur la page qui reprend ses plats",
});
const copyingText = defineMessage({
  id: "staff.items.copy.pending",
  defaultMessage: "Reprise…",
  description: "bouton « Reprendre » d'un jour précédent pendant l'envoi",
});

interface CopyItemsListProps {
  /** Earlier takeaway days of the restaurant that have items, the latest first. */
  sources: readonly CopySource[];
  /** The day whose items are being copied; `null` while none is. */
  copying: CopySource["id"] | null;
  /** Copies the items of `source` at the end of the day's list. */
  onCopy: (source: CopySource) => void;
}

/**
 * The earlier takeaway days of a restaurant, each with its date and its dishes, and a button that copies them; or
 * a sentence when there is none.
 */
export function CopyItemsList({ sources, copying, onCopy }: CopyItemsListProps) {
  const intl = useIntl();
  if (sources.length === 0) {
    return (
      <p className={styles["empty"]}>
        <FormattedMessage
          id="staff.items.copy.empty"
          defaultMessage="Aucun jour de plats à emporter avant celui-ci n'a de plats à reprendre. Ajoutez-les un par un."
          description="page qui reprend les plats d'un jour précédent, quand le restaurant n'en a aucun"
        />
      </p>
    );
  }
  return (
    <ul className={styles["list"]}>
      {sources.map((source) => (
        <li key={source.id} className={styles["row"]}>
          <div className={styles["day"]}>
            <p className={styles["head"]}>
              <b className={styles["date"]}>{formatLongDate(source.date)}</b>
              {source.status === "draft" ? (
                <span className={styles["mark"]}>{intl.formatMessage(draftText)}</span>
              ) : null}
              {source.status === "cancelled" ? (
                <span className={styles["mark"]}>{intl.formatMessage(cancelledText)}</span>
              ) : null}
              {source.theme === "" ? null : <span className={styles["theme"]}>{source.theme}</span>}
            </p>
            <p className={styles["dishes"]}>{formatList(source.items)}</p>
          </div>
          <Button
            size="small"
            busy={copying === source.id}
            busyLabel={intl.formatMessage(copyingText)}
            disabled={copying !== null}
            aria-label={intl.formatMessage(copyLabel, { date: formatLongDate(source.date) })}
            onClick={() => {
              onCopy(source);
            }}
          >
            <FormattedMessage
              id="staff.items.copy.pick"
              defaultMessage="Reprendre"
              description="bouton d'un jour précédent qui ajoute ses plats au jour en cours"
            />
          </Button>
        </li>
      ))}
    </ul>
  );
}
