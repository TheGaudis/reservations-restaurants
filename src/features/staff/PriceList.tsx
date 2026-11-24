import { FormattedMessage } from "react-intl";

import type { Restaurant } from "@/features/restaurants/restaurant-query";
import { formatCents } from "@/intl/amounts";

import styles from "@/features/staff/PriceList.module.css";

/** The three prices of a menu, read-only: those of a restaurant, or those a service copied. */
export function PriceList({ prices }: { prices: Restaurant["defaultPrices"] }) {
  return (
    <dl className={styles["list"]}>
      <div className={styles["price"]}>
        <dt>
          <FormattedMessage
            id="staff.prices.student"
            defaultMessage="Élève"
            description="tarif d'un menu pour un élève, côté équipe"
          />
        </dt>
        <dd>{formatCents(prices.student)}</dd>
      </div>
      <div className={styles["price"]}>
        <dt>
          <FormattedMessage
            id="staff.prices.staff"
            defaultMessage="Personnel"
            description="tarif d'un menu pour un professeur ou un personnel, côté équipe"
          />
        </dt>
        <dd>{formatCents(prices.staff)}</dd>
      </div>
      <div className={styles["price"]}>
        <dt>
          <FormattedMessage
            id="staff.prices.external"
            defaultMessage="Extérieur"
            description="tarif d'un menu pour une personne extérieure, côté équipe"
          />
        </dt>
        <dd>{formatCents(prices.external)}</dd>
      </div>
    </dl>
  );
}
