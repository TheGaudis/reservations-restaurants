import { createContext, useContext } from "react";
import { createPortal } from "react-dom";
import { FormattedMessage } from "react-intl";

import styles from "@/features/shell/SiteFooter.module.css";

/** Where the foot of the page holds the word about live counts: the page that shows counts puts it there. */
export const LiveCountsSlot = createContext<HTMLElement | null>(null);

/** That the counts follow the bookings live, in the foot of the page. */
export function LiveCountsText() {
  return (
    <p className={styles["note"]}>
      <FormattedMessage
        id="shell.footer.note"
        defaultMessage="Les places restantes se mettent à jour en direct, sans recharger la page."
        description="pied de page des pages qui montrent des places ou des portions restantes : elles suivent les réservations en temps réel"
      />
    </p>
  );
}

/**
 * Rendered by a page while it shows seats or portions left: the word about them goes to the foot of the page. A page
 * whose counts depend on its state (a service once booked, cancelled or closed shows none) says so by rendering it
 * or not.
 */
export function LiveCountsNote() {
  const slot = useContext(LiveCountsSlot);
  return slot === null ? null : createPortal(<LiveCountsText />, slot);
}
