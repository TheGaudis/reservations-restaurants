import type { ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl, type MessageDescriptor } from "react-intl";

import { lineKey } from "@/features/booking/order-rules";
import { choiceTallies } from "@/features/staff/order-tallies";
import { diningRoomRows, kitchenObservations } from "@/features/staff/print-sheets";
import { kitchen, printedAtText, sheetKicker } from "@/features/staff/PrintSheets";
import { removedAccountText } from "@/features/staff/staff-messages";
import type { ItemsStaffService, StaffOrder } from "@/features/staff/staff-service-query";
import { formatCents } from "@/intl/amounts";
import { formatLongDate, formatParisDayTime } from "@/intl/dates";

import itemStyles from "@/features/staff/ItemsPrintSheets.module.css";
import styles from "@/features/staff/PrintSheets.module.css";

const pickUp = defineMessage({
  id: "staff.print.pickUp.title",
  defaultMessage: "Retrait",
  description: "feuille imprimée pour le retrait des commandes à emporter : son nom, en tête",
});
const ordersCount = defineMessage<{ orders: number; portions: number }>({
  id: "staff.print.orders",
  defaultMessage:
    "{orders, plural, one {# commande} other {# commandes}} · {portions, plural, one {# plat} other {# plats}}",
  description: "feuilles imprimées d'un jour de plats à emporter : nombre de commandes et de plats",
});
const toTick = defineMessage({
  id: "staff.print.pickUp.toTick",
  defaultMessage: "À cocher",
  description: "feuille de retrait : texte masqué de la case à cocher de chaque commande",
});
const lineText = defineMessage<{ quantity: number; name: string }>({
  id: "staff.print.pickUp.line",
  defaultMessage: "{quantity, number} × {name}",
  description: "feuille de retrait : une ligne d'une commande (« 2 × Lasagnes »)",
});
const removedItem = defineMessage({
  id: "staff.print.removedItem",
  defaultMessage: "Plat retiré",
  description: "feuilles imprimées : à la place du nom d'un plat retiré depuis",
});
const orderedOf = defineMessage<{ ordered: number; stock: number }>({
  id: "staff.print.kitchen.ordered",
  defaultMessage: "{ordered, number} / {stock, number}",
  description: "feuille de la cuisine : portions commandées d'un plat sur la quantité préparée",
});
const tallyText = defineMessage<{ count: number; choice: string }>({
  id: "staff.print.kitchen.tally",
  defaultMessage: "{count, number} {choice}",
  description: "feuille de la cuisine : portions qui ont pris un choix d'une option (« 5 Frites »)",
});
const remarksTitle = defineMessage<{ count: number }>({
  id: "staff.print.kitchen.remarks",
  defaultMessage: "Remarques ({count, number})",
  description:
    "feuille de la cuisine d'un jour de plats à emporter : titre des remarques des commandes",
});

interface ItemsPrintSheetsProps {
  restaurantName: string;
  service: ItemsStaffService;
  /** When the page was loaded, from its loader. */
  printedAt: number;
}

/**
 * The two printed sheets of a takeaway day, each on its own page: the orders to hand out by name, with a box to
 * tick, and the kitchen's portions per item and per choice with the remarks gathered.
 */
export function ItemsPrintSheets({ restaurantName, service, printedAt }: ItemsPrintSheetsProps) {
  const orders = diningRoomRows(service.bookings);
  return (
    <div className={styles["sheets"]}>
      <Sheet name={pickUp} restaurantName={restaurantName} service={service} printedAt={printedAt}>
        <PickUpTable orders={orders} />
      </Sheet>
      <Sheet name={kitchen} restaurantName={restaurantName} service={service} printedAt={printedAt}>
        <KitchenItems service={service} />
        <Remarks orders={kitchenObservations(service.bookings)} />
      </Sheet>
    </div>
  );
}

interface SheetProps extends ItemsPrintSheetsProps {
  name: MessageDescriptor;
  children: ReactNode;
}

/** One page: the day, how many orders and portions, when it was printed, then what the sheet is for. */
function Sheet({ name, restaurantName, service, printedAt, children }: SheetProps) {
  const intl = useIntl();
  const kicker = intl.formatMessage(sheetKicker, {
    sheet: intl.formatMessage(name),
    restaurant: restaurantName,
  });
  const portions = service.detail.items.reduce((sum, item) => sum + item.ordered, 0);
  return (
    <section className={styles["sheet"]} aria-label={kicker}>
      <header className={styles["head"]}>
        <div className={styles["service"]}>
          <p className={styles["kicker"]}>{kicker}</p>
          <h2 className={styles["date"]}>{formatLongDate(service.date)}</h2>
          {service.theme === "" ? null : <p className={styles["theme"]}>{service.theme}</p>}
        </div>
        <div className={styles["counts"]}>
          <p className={styles["booked"]}>
            {intl.formatMessage(ordersCount, { orders: service.totals.bookings, portions })}
          </p>
          <p className={styles["printed"]}>
            {intl.formatMessage(printedAtText, { when: formatParisDayTime(printedAt) })}
          </p>
        </div>
      </header>
      {children}
    </section>
  );
}

/** The counter's list: a box to tick when handed out, the name, the lines with their choices, the amount. */
function PickUpTable({ orders }: { orders: readonly StaffOrder[] }) {
  const intl = useIntl();
  return (
    <table className={styles["table"]}>
      <thead>
        <tr>
          <th scope="col" className={styles["tick"]}>
            <span className="visually-hidden">
              <FormattedMessage
                id="staff.print.pickUp.column.handedOut"
                defaultMessage="Remis"
                description="feuille de retrait : colonne des cases à cocher quand la commande est remise"
              />
            </span>
          </th>
          <th scope="col">
            <FormattedMessage
              id="staff.print.pickUp.column.name"
              defaultMessage="Nom"
              description="feuille de retrait : colonne"
            />
          </th>
          <th scope="col">
            <FormattedMessage
              id="staff.print.pickUp.column.order"
              defaultMessage="Commande"
              description="feuille de retrait : colonne des plats de chaque commande"
            />
          </th>
          <th scope="col" className={styles["count"]}>
            <FormattedMessage
              id="staff.print.pickUp.column.total"
              defaultMessage="À régler"
              description="feuille de retrait : colonne du montant de chaque commande"
            />
          </th>
        </tr>
      </thead>
      <tbody>
        {orders.length === 0 ? (
          <tr>
            <td colSpan={4} className={styles["none"]}>
              <FormattedMessage
                id="staff.print.pickUp.empty"
                defaultMessage="Aucune commande."
                description="feuille de retrait : aucune commande active"
              />
            </td>
          </tr>
        ) : null}
        {orders.map((order) => (
          <tr key={order.id}>
            <td className={styles["tick"]}>
              <span className={styles["box"]} aria-hidden="true" />
              <span className="visually-hidden">{intl.formatMessage(toTick)}</span>
            </td>
            <td className={styles["name"]}>
              <span data-missing={order.name === null || undefined}>
                {order.name ?? intl.formatMessage(removedAccountText)}
              </span>
              {order.className === null ? null : (
                <span className={styles["class"]}>{order.className}</span>
              )}
            </td>
            <td>
              <ul className={itemStyles["lines"]}>
                {order.lines.map((line) => (
                  <li key={lineKey(line)}>
                    <b>
                      {intl.formatMessage(lineText, {
                        quantity: line.quantity,
                        name: line.name ?? intl.formatMessage(removedItem),
                      })}
                    </b>
                    {line.choices.length === 0 ? null : (
                      <span className={styles["class"]}>{intl.formatList(line.choices)}</span>
                    )}
                  </li>
                ))}
              </ul>
              {order.observation === "" ? null : (
                <p className={itemStyles["remark"]}>{order.observation}</p>
              )}
            </td>
            <td className={styles["count"]} data-strong>
              {formatCents(order.total)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** What the kitchen prepares, large: the portions of each item, then how many took each choice of its options. */
function KitchenItems({ service }: { service: ItemsStaffService }) {
  const intl = useIntl();
  return (
    <ul className={itemStyles["items"]}>
      {service.detail.items.map((item) => (
        <li key={item.id} className={itemStyles["item"]}>
          <p className={itemStyles["head"]}>
            <span className={itemStyles["number"]}>{item.ordered}</span>
            <span className={itemStyles["name"]}>{item.name}</span>
            <span className={itemStyles["stock"]}>
              {intl.formatMessage(orderedOf, { ordered: item.ordered, stock: item.stock })}
            </span>
          </p>
          {choiceTallies(item, service.bookings).map((group) => (
            <p key={group.id} className={itemStyles["group"]}>
              <span className={itemStyles["label"]}>{group.label}</span>
              {group.choices.map((choice) => (
                <span key={choice.id} className={itemStyles["tally"]}>
                  {intl.formatMessage(tallyText, { count: choice.count, choice: choice.label })}
                </span>
              ))}
            </p>
          ))}
        </li>
      ))}
    </ul>
  );
}

/** The remarks of the orders, with whose they are. */
function Remarks({ orders }: { orders: readonly StaffOrder[] }) {
  const intl = useIntl();
  return (
    <div className={styles["observations"]}>
      <h3 className={styles["subtitle"]}>
        {intl.formatMessage(remarksTitle, { count: orders.length })}
      </h3>
      {orders.length === 0 ? (
        <p className={styles["none"]}>
          <FormattedMessage
            id="staff.print.kitchen.noRemark"
            defaultMessage="Aucune remarque."
            description="feuille de la cuisine d'un jour de plats à emporter : aucune commande ne porte de remarque"
          />
        </p>
      ) : (
        <ul className={styles["list"]}>
          {orders.map((order) => (
            <li key={order.id} className={styles["item"]}>
              <span className={styles["who"]}>
                {order.name ?? intl.formatMessage(removedAccountText)}
              </span>
              <span className={styles["observation"]}>{order.observation}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
