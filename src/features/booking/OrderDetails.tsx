import { useId, type ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { MyOrder } from "@/features/booking/bookings-query";
import { lineKey } from "@/features/booking/order-rules";
import { formatCents } from "@/intl/amounts";

import styles from "@/features/booking/OrderDetails.module.css";

const lineText = defineMessage<{ quantity: number; name: string }>({
  id: "order.details.line",
  defaultMessage: "{quantity, number} × {name}",
  description: "une ligne d'une commande à emporter (« 2 × Lasagnes »)",
});
const removedItem = defineMessage({
  id: "order.details.removed",
  defaultMessage: "Plat retiré",
  description:
    "ligne d'une commande dont le plat a été retiré de la carte depuis, à la place de son nom",
});

interface OrderDetailsProps {
  order: Pick<MyOrder, "detail" | "observation" | "total">;
  /** Muted line under the amount: until when the order can change. */
  foot?: ReactNode;
}

/** What the account ordered: one line per order line with its choices and amount, the remark, the amount to pay. */
export function OrderDetails({ order, foot }: OrderDetailsProps) {
  const intl = useIntl();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className={`kicker ${styles["title"]}`}>
        <FormattedMessage
          id="order.details.title"
          defaultMessage="Vous avez commandé"
          description="titre de la commande du compte, sur la page du jour"
        />
      </h2>
      <ul className={styles["lines"]}>
        {order.detail.lines.map((line) => (
          <li key={lineKey(line)} className={styles["line"]}>
            <span className={styles["what"]}>
              <span>
                {intl.formatMessage(lineText, {
                  quantity: line.quantity,
                  name: line.name ?? intl.formatMessage(removedItem),
                })}
              </span>
              {line.choices.length === 0 ? null : (
                <span className={styles["choices"]}>{intl.formatList(line.choices)}</span>
              )}
            </span>
            <span className={styles["amount"]}>{formatCents(line.quantity * line.unitPrice)}</span>
          </li>
        ))}
        {order.observation === "" ? null : (
          <li className={styles["line"]}>
            <span className={styles["label"]}>
              <FormattedMessage
                id="order.details.observation"
                defaultMessage="Remarque"
                description="ligne de la remarque d'une commande"
              />
            </span>
            <span className={styles["observation"]}>{order.observation}</span>
          </li>
        )}
        <li className={styles["line"]} data-total="">
          <span className={styles["label"]}>
            <FormattedMessage
              id="booking.details.total"
              defaultMessage="À régler sur place"
              description="ligne du montant d'une réservation, payé au restaurant"
            />
          </span>
          <span className={styles["amount"]}>{formatCents(order.total)}</span>
        </li>
      </ul>
      {foot === undefined ? null : <p className={styles["foot"]}>{foot}</p>}
    </section>
  );
}
