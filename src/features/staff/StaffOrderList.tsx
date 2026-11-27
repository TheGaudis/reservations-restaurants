import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { lineKey } from "@/features/booking/order-rules";
import {
  cancelRowAction,
  editRowAction,
  removedAccountText,
} from "@/features/staff/staff-messages";
import type { StaffOrder } from "@/features/staff/staff-service-query";
import { formatCents } from "@/intl/amounts";
import { formatList } from "@/intl/lists";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { ConfirmButton } from "@/ui/button/ConfirmButton";

import styles from "@/features/staff/StaffBookingList.module.css";
import orderStyles from "@/features/staff/StaffOrderList.module.css";

const lineText = defineMessage<{ quantity: number; name: string }>({
  id: "staff.orders.line",
  defaultMessage: "{quantity, number} × {name}",
  description: "liste des commandes côté équipe : une ligne d'une commande (« 2 × Lasagnes »)",
});
const removedItem = defineMessage({
  id: "staff.orders.removedItem",
  defaultMessage: "Plat retiré",
  description: "liste des commandes côté équipe : à la place du nom d'un plat retiré depuis",
});
const cancelledSummary = defineMessage<{ count: number }>({
  id: "staff.orders.cancelled",
  defaultMessage: "{count, plural, one {# commande annulée} other {# commandes annulées}}",
  description: "liste des commandes côté équipe : titre repliable des commandes annulées",
});
const cancelDetail = defineMessage<{ name: string }>({
  id: "staff.orders.cancel.confirm",
  defaultMessage: "Annuler la commande de {name} ?",
  description:
    "liste des commandes côté équipe : ce que confirme le second appui sur « Annuler », avec le nom de la personne",
});
const editLabel = defineMessage<{ name: string }>({
  id: "staff.orders.edit.label",
  defaultMessage: "Modifier la commande de {name}",
  description: "liste des commandes côté équipe : nom accessible du lien « Modifier » d'une ligne",
});

/** What a list of an open day lets staff do with each active order. */
interface OrderActions {
  restaurant: string;
  date: IsoDate;
  onCancel: (order: StaffOrder, name: string) => void;
  /** The order whose cancellation is being sent. */
  cancelling: StaffOrder["id"] | null;
}

interface OrderRowProps {
  order: StaffOrder;
  actions: OrderActions | null;
}

function OrderRow({ order, actions }: OrderRowProps) {
  const intl = useIntl();
  const name = order.name ?? intl.formatMessage(removedAccountText);
  return (
    <li className={styles["row"]}>
      <div className={styles["who"]}>
        <span className={styles["name"]} data-missing={order.name === null || undefined}>
          {name}
        </span>
        {order.className === null ? null : (
          <span className={styles["class"]}>{order.className}</span>
        )}
      </div>
      <div className={styles["seats"]}>
        <span className={styles["count"]}>{formatCents(order.total)}</span>
      </div>
      <ul className={orderStyles["lines"]}>
        {order.lines.map((line) => (
          <li key={lineKey(line)}>
            <span className={orderStyles["line"]}>
              {intl.formatMessage(lineText, {
                quantity: line.quantity,
                name: line.name ?? intl.formatMessage(removedItem),
              })}
            </span>
            {line.choices.length === 0 ? null : (
              <span className={orderStyles["choices"]}>{formatList(line.choices)}</span>
            )}
          </li>
        ))}
      </ul>
      {order.observation === "" ? null : (
        <p className={styles["observation"]}>{order.observation}</p>
      )}
      {actions === null ? null : (
        <div className={styles["actions"]}>
          <ButtonLink
            to="/staff/$restaurant/$date/bookings/$bookingId"
            params={{ restaurant: actions.restaurant, date: actions.date, bookingId: order.id }}
            size="small"
            aria-label={intl.formatMessage(editLabel, { name })}
          >
            <FormattedMessage {...editRowAction} />
          </ButtonLink>
          <ConfirmButton
            size="small"
            detail={intl.formatMessage(cancelDetail, { name })}
            showDetail
            busy={actions.cancelling === order.id}
            onConfirm={() => {
              actions.onCancel(order, name);
            }}
          >
            <FormattedMessage {...cancelRowAction} />
          </ConfirmButton>
        </div>
      )}
    </li>
  );
}

interface StaffOrderListProps {
  orders: readonly StaffOrder[];
  /** Change and cancel on each active order; `null` for a cancelled day. */
  actions: OrderActions | null;
}

/**
 * The orders of a takeaway day for the counter, by name: their lines with the choices, the remark, the amount to
 * pay, each with « Modifier » and « Annuler » when `actions` are given; the cancelled ones folded away.
 */
export function StaffOrderList({ orders, actions }: StaffOrderListProps) {
  const intl = useIntl();
  const active = orders.filter((order) => order.status === "active");
  const cancelled = orders.filter((order) => order.status === "cancelled");
  return (
    <div className={styles["bookings"]}>
      {active.length === 0 ? (
        <p className={styles["empty"]}>
          <FormattedMessage
            id="staff.orders.empty"
            defaultMessage="Aucune commande pour l'instant."
            description="liste des commandes côté équipe : aucune commande active"
          />
        </p>
      ) : (
        <ul className={styles["list"]}>
          {active.map((order) => (
            <OrderRow key={order.id} order={order} actions={actions} />
          ))}
        </ul>
      )}
      {cancelled.length === 0 ? null : (
        <details className={styles["cancelled"]}>
          <summary>{intl.formatMessage(cancelledSummary, { count: cancelled.length })}</summary>
          <ul className={styles["list"]}>
            {cancelled.map((order) => (
              <OrderRow key={order.id} order={order} actions={null} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
