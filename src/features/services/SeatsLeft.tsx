import { defineMessage, useIntl } from "react-intl";

import { capacityClass, remaining } from "@/domain/capacity";
import type { MenuService } from "@/features/services/services-query";

import styles from "@/features/services/SeatsLeft.module.css";

const seatsLeftText = defineMessage<{ left: number }>({
  id: "agenda.card.seatsLeft",
  defaultMessage: "{left, plural, =0 {Complet} one {# place restante} other {# places restantes}}",
  description:
    "places encore libres d'un service, en toutes lettres ; « Complet » quand il n'en reste pas",
});

/** « 8 places restantes », stressed only when few seats remain, or none. */
export function SeatsLeft({ detail }: { detail: MenuService["detail"] }) {
  const intl = useIntl();
  return (
    <p className={styles["seats"]} data-state={capacityClass(detail.capacity, detail.seatsBooked)}>
      {intl.formatMessage(seatsLeftText, { left: remaining(detail.capacity, detail.seatsBooked) })}
    </p>
  );
}
