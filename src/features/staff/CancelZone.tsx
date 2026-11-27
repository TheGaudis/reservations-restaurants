import { defineMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { ButtonLink } from "@/ui/button/ButtonLink";

import styles from "@/features/staff/CancelZone.module.css";

const warningText = defineMessage<{ mode: string }>({
  id: "staff.service.cancelZone.text",
  defaultMessage:
    "{mode, select, items {Annuler ce jour prévient les personnes qui ont commandé.} other {Annuler ce service prévient les personnes inscrites.}}",
  description:
    "phrase au bas de la page d'un jour publié côté équipe, au-dessus du lien « Annuler le service », séparée du reste",
});
const cancelText = defineMessage({
  id: "staff.service.cancel",
  defaultMessage: "Annuler le service",
  description: "page d'un jour côté équipe : lien vers la confirmation de l'annulation du service",
});

interface CancelZoneProps {
  restaurant: string;
  date: IsoDate;
  mode: "menu" | "items";
}

/** At the very bottom of a published day's page, apart from the routine actions: the way to cancel it. */
export function CancelZone({ restaurant, date, mode }: CancelZoneProps) {
  const intl = useIntl();
  return (
    <div className={styles["zone"]}>
      <p className={styles["text"]}>{intl.formatMessage(warningText, { mode })}</p>
      <ButtonLink
        to="/staff/$restaurant/$date/cancel"
        params={{ restaurant, date }}
        variant="danger"
        size="small"
      >
        {intl.formatMessage(cancelText)}
      </ButtonLink>
    </div>
  );
}
