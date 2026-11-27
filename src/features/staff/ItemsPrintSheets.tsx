import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { lineKey } from "@/features/booking/order-rules";
import { choiceTallies } from "@/features/staff/order-tallies";
import {
  amountDue,
  diningRoomRows,
  itemSales,
  kitchenObservations,
} from "@/features/staff/print-sheets";
import {
  dotted,
  EmptyRow,
  OpenedByInfo,
  PersonName,
  PrintClosing,
  PrintFrame,
  PrintInfo,
  PrintRemarks,
  PrintTotal,
  SheetStack,
  ThemeInfo,
  TickCell,
  TickHead,
} from "@/features/staff/PrintFrame";
import { kitchen, type PrintSheetsProps } from "@/features/staff/PrintSheets";
import type { ItemsStaffService, StaffOrder } from "@/features/staff/staff-service-query";
import { formatCents } from "@/intl/amounts";
import { formatList } from "@/intl/lists";

import styles from "@/features/staff/ItemsPrintSheets.module.css";
import frame from "@/features/staff/PrintFrame.module.css";

const pickUp = defineMessage({
  id: "staff.print.pickUp.title",
  defaultMessage: "Retrait",
  description: "feuille imprimée pour le retrait des commandes à emporter : son nom, en tête",
});
const ordersTitle = defineMessage<{ count: number }>({
  id: "staff.print.pickUp.orders",
  defaultMessage: "Par client ({count, number})",
  description: "feuille de retrait : titre du tableau des commandes, avec leur nombre",
});
const ordersCount = defineMessage<{ count: number }>({
  id: "staff.print.total.orders",
  defaultMessage: "{count, plural, one {# commande} other {# commandes}}",
  description: "feuille de retrait : nombre de commandes du total du jour (« 4 commandes »)",
});
const portionsCount = defineMessage<{ count: number }>({
  id: "staff.print.total.portions",
  defaultMessage: "{count, plural, one {# portion} other {# portions}}",
  description: "feuille de retrait : nombre de portions du total du jour (« 13 portions »)",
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
  description: "feuilles imprimées : portions commandées d'un plat sur la quantité préparée",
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

interface Service {
  service: ItemsStaffService;
}

type SheetProps = Omit<PrintSheetsProps, "only"> & Service;

/**
 * The printed sheets of a takeaway day, each on its own page: the orders to hand out by name, with a box to tick
 * and what each owes, then the kitchen's portions per item and per choice with the remarks gathered.
 */
export function ItemsPrintSheets({ service, only, ...frameProps }: PrintSheetsProps & Service) {
  return (
    <SheetStack>
      {only === "kitchen" ? null : <PickUpSheet service={service} {...frameProps} />}
      {only === "list" ? null : <KitchenSheet service={service} {...frameProps} />}
    </SheetStack>
  );
}

/** « Note », left out when the day has none. */
function NoteInfo({ note }: { note: string }) {
  if (note === "") return null;
  return (
    <PrintInfo
      wide
      label={
        <FormattedMessage
          id="staff.print.info.note"
          defaultMessage="Note"
          description="feuilles imprimées d'un jour de plats à emporter : intitulé de la note du jour"
        />
      }
    >
      {note}
    </PrintInfo>
  );
}

function PickUpSheet({ service, ...frameProps }: SheetProps) {
  const intl = useIntl();
  const orders = diningRoomRows(service.bookings);
  const portions = service.detail.items.reduce((sum, item) => sum + item.ordered, 0);
  return (
    <PrintFrame
      {...frameProps}
      sheet={pickUp}
      date={service.date}
      infos={
        <>
          <ThemeInfo theme={service.theme} />
          <NoteInfo note={service.note} />
          <OpenedByInfo openerName={service.openerName} />
        </>
      }
    >
      <h3 className={frame["section"]}>
        {intl.formatMessage(ordersTitle, { count: orders.length })}
      </h3>
      <PickUpTable orders={orders} />
      <PrintClosing
        recap={
          <>
            <h3 className={frame["section"]}>
              <FormattedMessage
                id="staff.print.pickUp.byItem"
                defaultMessage="Récapitulatif par plat"
                description="feuille de retrait : titre du tableau des plats du jour"
              />
            </h3>
            <ItemsTable service={service} orders={orders} />
          </>
        }
      >
        <PrintTotal
          label={
            <FormattedMessage
              id="staff.print.total.day"
              defaultMessage="Total du jour"
              description="feuille de retrait : intitulé du total"
            />
          }
        >
          {dotted(intl, [
            intl.formatMessage(ordersCount, { count: orders.length }),
            intl.formatMessage(portionsCount, { count: portions }),
            amountDue(orders) > 0 ? formatCents(amountDue(orders)) : "",
          ])}
        </PrintTotal>
      </PrintClosing>
    </PrintFrame>
  );
}

/** The counter's list: a box to tick when handed out, who, the lines with their choices, the portions, the amount. */
function PickUpTable({ orders }: { orders: readonly StaffOrder[] }) {
  const intl = useIntl();
  return (
    <table className={frame["table"]}>
      <thead>
        <tr>
          <TickHead>
            <FormattedMessage
              id="staff.print.pickUp.column.handedOut"
              defaultMessage="Remis"
              description="feuille de retrait : colonne des cases à cocher quand la commande est remise"
            />
          </TickHead>
          <th scope="col">
            <FormattedMessage
              id="staff.print.pickUp.column.name"
              defaultMessage="Nom"
              description="feuille de retrait : colonne"
            />
          </th>
          <th scope="col">
            <FormattedMessage
              id="staff.print.pickUp.column.className"
              defaultMessage="Classe"
              description="feuille de retrait : colonne de la classe ou du service"
            />
          </th>
          <th scope="col">
            <FormattedMessage
              id="staff.print.pickUp.column.order"
              defaultMessage="Plats"
              description="feuille de retrait : colonne des plats de chaque commande"
            />
          </th>
          <th scope="col" data-align="end">
            <FormattedMessage
              id="staff.print.pickUp.column.portions"
              defaultMessage="Portions"
              description="feuille de retrait : colonne du nombre de portions de chaque commande"
            />
          </th>
          <th scope="col" data-align="end">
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
          <EmptyRow columns={6}>
            <FormattedMessage
              id="staff.print.pickUp.empty"
              defaultMessage="Aucune commande."
              description="feuille de retrait : aucune commande active"
            />
          </EmptyRow>
        ) : null}
        {orders.map((order) => (
          <tr key={order.id}>
            <TickCell />
            <td>
              <PersonName name={order.name} />
            </td>
            <td>{order.className}</td>
            <td>
              <ul className={styles["lines"]}>
                {order.lines.map((line) => (
                  <li key={lineKey(line)}>
                    <b>
                      {intl.formatMessage(lineText, {
                        quantity: line.quantity,
                        name: line.name ?? intl.formatMessage(removedItem),
                      })}
                    </b>
                    {line.choices.length === 0 ? null : (
                      <span className={styles["choices"]}>{formatList(line.choices)}</span>
                    )}
                  </li>
                ))}
              </ul>
              {order.observation === "" ? null : (
                <p className={styles["remark"]}>{order.observation}</p>
              )}
            </td>
            <td data-align="end">{order.lines.reduce((sum, line) => sum + line.quantity, 0)}</td>
            <td className={styles["due"]} data-align="end">
              {order.total > 0 ? formatCents(order.total) : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Every item of the day: its price, what is ordered of what was prepared, and what that amounts to. */
function ItemsTable({ service, orders }: Service & { orders: readonly StaffOrder[] }) {
  const intl = useIntl();
  return (
    <table className={frame["table"]}>
      <thead>
        <tr>
          <th scope="col">
            <FormattedMessage
              id="staff.print.pickUp.column.item"
              defaultMessage="Plat"
              description="feuille de retrait, récapitulatif par plat : colonne"
            />
          </th>
          <th scope="col" data-align="end">
            <FormattedMessage
              id="staff.print.pickUp.column.unitPrice"
              defaultMessage="Prix unitaire"
              description="feuille de retrait, récapitulatif par plat : colonne"
            />
          </th>
          <th scope="col" data-align="end">
            <FormattedMessage
              id="staff.print.pickUp.column.ordered"
              defaultMessage="Portions"
              description="feuille de retrait, récapitulatif par plat : colonne des portions commandées sur la quantité préparée"
            />
          </th>
          <th scope="col" data-align="end">
            <FormattedMessage
              id="staff.print.pickUp.column.amount"
              defaultMessage="Montant"
              description="feuille de retrait, récapitulatif par plat : colonne"
            />
          </th>
        </tr>
      </thead>
      <tbody>
        {service.detail.items.length === 0 ? (
          <EmptyRow columns={4}>
            <FormattedMessage
              id="staff.print.pickUp.noItem"
              defaultMessage="Aucun plat."
              description="feuille de retrait, récapitulatif par plat : jour sans plat"
            />
          </EmptyRow>
        ) : null}
        {service.detail.items.map((item) => {
          const { amount } = itemSales(item.id, orders);
          return (
            <tr key={item.id}>
              <td>{item.name}</td>
              <td data-align="end">{formatCents(item.price)}</td>
              <td data-align="end">
                {intl.formatMessage(orderedOf, { ordered: item.ordered, stock: item.stock })}
              </td>
              <td data-align="end">{amount > 0 ? formatCents(amount) : null}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function KitchenSheet({ service, ...frameProps }: SheetProps) {
  const intl = useIntl();
  return (
    <PrintFrame
      {...frameProps}
      sheet={kitchen}
      date={service.date}
      infos={
        <>
          <ThemeInfo theme={service.theme} />
          <NoteInfo note={service.note} />
          <OpenedByInfo openerName={service.openerName} />
        </>
      }
    >
      <KitchenItems service={service} />
      <PrintRemarks
        title={intl.formatMessage(remarksTitle, { count: service.totals.observations })}
        empty={
          <FormattedMessage
            id="staff.print.kitchen.noRemark"
            defaultMessage="Aucune remarque."
            description="feuille de la cuisine d'un jour de plats à emporter : aucune commande ne porte de remarque"
          />
        }
        remarks={kitchenObservations(service.bookings).map((order) => ({
          id: order.id,
          name: order.name,
          text: order.observation,
        }))}
      />
    </PrintFrame>
  );
}

/** What the kitchen prepares, large: the portions of each item, then how many took each choice of its options. */
function KitchenItems({ service }: Service) {
  const intl = useIntl();
  return (
    <ul className={styles["items"]}>
      {service.detail.items.map((item) => (
        <li key={item.id} className={styles["item"]}>
          <p className={styles["head"]}>
            <span className={styles["number"]} data-empty={item.ordered === 0 || undefined}>
              {item.ordered}
            </span>
            <span className={styles["name"]}>{item.name}</span>
            <span className={styles["stock"]}>
              {intl.formatMessage(orderedOf, { ordered: item.ordered, stock: item.stock })}
            </span>
          </p>
          {choiceTallies(item, service.bookings).map((group) => (
            <p key={group.id} className={styles["group"]}>
              <span className={styles["label"]}>{group.label}</span>
              {group.choices.map((choice) => (
                <span key={choice.id} className={styles["tally"]}>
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
