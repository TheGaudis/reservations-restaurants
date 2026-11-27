import { defineMessage, FormattedMessage, useIntl, type IntlShape } from "react-intl";

import { amountDue, diningRoomRows, kitchenObservations } from "@/features/staff/print-sheets";
import {
  BlankCell,
  dotted,
  EmptyRow,
  joinParts,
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
  type SheetKind,
} from "@/features/staff/PrintFrame";
import type { MenuStaffService, StaffBooking } from "@/features/staff/staff-service-query";
import { formatCents, seatsText } from "@/intl/amounts";

import frame from "@/features/staff/PrintFrame.module.css";
import styles from "@/features/staff/PrintSheets.module.css";

const diningRoom = defineMessage({
  id: "staff.print.room.title",
  defaultMessage: "Salle",
  description: "feuille imprimée pour la salle : son nom, en tête de la feuille",
});
export const kitchen = defineMessage({
  id: "staff.print.kitchen.title",
  defaultMessage: "Cuisine",
  description: "feuille imprimée pour la cuisine : son nom, en tête de la feuille",
});
const seatsBooked = defineMessage<{ seats: number; capacity: number }>({
  id: "staff.print.seatsBooked",
  defaultMessage:
    "{seats, number} / {capacity, number} {seats, plural, one {couvert réservé} other {couverts réservés}}",
  description:
    "feuilles imprimées : couverts réservés sur la capacité (« 22 / 30 couverts réservés »)",
});
const comma = defineMessage<{ before: string; after: string }>({
  id: "staff.print.total.comma",
  defaultMessage: "{before}, {after}",
  description: "feuille de la salle : séparateur du détail du total (« 8 élèves, 3 personnels »)",
});
const observationSeats = defineMessage<{ seats: number }>({
  id: "staff.print.kitchen.observationSeats",
  defaultMessage: "{seats, plural, one {# couvert} other {# couverts}}",
  description: "feuille de la cuisine : couverts de la réservation qui porte une observation",
});
const observationsTitle = defineMessage<{ count: number }>({
  id: "staff.print.kitchen.observations",
  defaultMessage: "Observations ({count, number})",
  description: "feuille de la cuisine : titre des observations des réservations",
});

type Totals = MenuStaffService["totals"];

const tiers = [
  {
    key: "students",
    of: (totals: Totals) => totals.guests.students,
    count: defineMessage<{ count: number }>({
      id: "staff.print.tier.students",
      defaultMessage: "{count, plural, one {# élève} other {# élèves}}",
      description: "feuille de la salle : détail du total (« 8 élèves »)",
    }),
    label: defineMessage<{ count: number }>({
      id: "staff.print.kitchen.students",
      defaultMessage: "{count, plural, one {élève} other {élèves}}",
      description: "feuille de la cuisine : sous le nombre de couverts au tarif élève",
    }),
  },
  {
    key: "staff",
    of: (totals: Totals) => totals.guests.staff,
    count: defineMessage<{ count: number }>({
      id: "staff.print.tier.staff",
      defaultMessage: "{count, plural, one {# personnel} other {# personnels}}",
      description: "feuille de la salle : détail du total (« 3 personnels »)",
    }),
    label: defineMessage<{ count: number }>({
      id: "staff.print.kitchen.staff",
      defaultMessage: "{count, plural, one {personnel} other {personnels}}",
      description: "feuille de la cuisine : sous le nombre de couverts au tarif personnel",
    }),
  },
  {
    key: "externals",
    of: (totals: Totals) => totals.guests.externals,
    count: defineMessage<{ count: number }>({
      id: "staff.print.tier.externals",
      defaultMessage: "{count, plural, one {# extérieur} other {# extérieurs}}",
      description: "feuille de la salle : détail du total (« 1 extérieur »)",
    }),
    label: defineMessage<{ count: number }>({
      id: "staff.print.kitchen.externals",
      defaultMessage: "{count, plural, one {extérieur} other {extérieurs}}",
      description: "feuille de la cuisine : sous le nombre de couverts au tarif extérieur",
    }),
  },
] as const;

const seatsLabel = defineMessage<{ count: number }>({
  id: "staff.print.kitchen.seats",
  defaultMessage: "{count, plural, one {couvert} other {couverts}}",
  description: "feuille de la cuisine : sous le nombre total de couverts",
});

export interface PrintSheetsProps {
  restaurantName: string;
  /** Colours of the restaurant. */
  accent: "r1" | "r2" | undefined;
  /** When the page was loaded, from its loader. */
  printedAt: number;
  /** The one sheet to show; both without it. */
  only?: SheetKind | undefined;
}

/**
 * The printed sheets of a `menu` service, each on its own page: the dining room's list, by name, with what the room
 * fills in by hand, and the kitchen's numbers with the observations gathered. On screen, a preview of the paper.
 */
export function PrintSheets({ service, only, ...frameProps }: PrintSheetsProps & Service) {
  return (
    <SheetStack>
      {only === "kitchen" ? null : <DiningRoomSheet service={service} {...frameProps} />}
      {only === "list" ? null : <KitchenSheet service={service} {...frameProps} />}
    </SheetStack>
  );
}

interface Service {
  service: MenuStaffService;
}

type SheetProps = Omit<PrintSheetsProps, "only"> & Service;

/** « Menu », wide, and « Places »: what both sheets say of the service. */
function MenuInfos({ service }: Service) {
  const intl = useIntl();
  return (
    <>
      <PrintInfo
        wide
        label={
          <FormattedMessage
            id="staff.print.info.menu"
            defaultMessage="Menu"
            description="feuilles imprimées d'un service : intitulé d'une information du jour"
          />
        }
      >
        {service.detail.menu}
      </PrintInfo>
      <PrintInfo
        label={
          <FormattedMessage
            id="staff.print.info.seats"
            defaultMessage="Places"
            description="feuilles imprimées d'un service : intitulé des couverts réservés sur la capacité"
          />
        }
      >
        {intl.formatMessage(seatsBooked, {
          seats: service.totals.seats,
          capacity: service.detail.capacity,
        })}
      </PrintInfo>
    </>
  );
}

/** « 12 couverts · 8 élèves, 3 personnels, 1 extérieur · 67,80 € »: a tier nobody took and no amount are left out. */
function totalText(intl: IntlShape, totals: Totals, amount: number): string {
  const detail = tiers
    .filter((tier) => tier.of(totals) > 0)
    .map((tier) => intl.formatMessage(tier.count, { count: tier.of(totals) }));
  return dotted(intl, [
    seatsText(totals.seats),
    joinParts(detail, (before, after) => intl.formatMessage(comma, { before, after })),
    amount > 0 ? formatCents(amount) : "",
  ]);
}

function DiningRoomSheet({ service, ...frameProps }: SheetProps) {
  const intl = useIntl();
  const bookings = diningRoomRows(service.bookings);
  return (
    <PrintFrame
      {...frameProps}
      sheet={diningRoom}
      date={service.date}
      infos={
        <>
          <ThemeInfo theme={service.theme} />
          <MenuInfos service={service} />
          <OpenedByInfo openerName={service.openerName} />
        </>
      }
    >
      <DiningRoomTable bookings={bookings} />
      <PrintClosing>
        <PrintTotal>{totalText(intl, service.totals, amountDue(bookings))}</PrintTotal>
      </PrintClosing>
    </PrintFrame>
  );
}

/** A count of a tier; nobody at that tier shows a light dash, so the numbers stand out. */
function CountCell({ count }: { count: number }) {
  return (
    <td data-align="center" data-tone={count === 0 ? "muted" : undefined}>
      {count === 0 ? (
        <FormattedMessage
          id="staff.print.room.noCount"
          defaultMessage="–"
          description="feuille de la salle : aucun couvert à ce tarif"
        />
      ) : (
        count
      )}
    </td>
  );
}

/**
 * The dining room's list, a grid under its groups of columns: a box to tick on arrival, who, what they booked, their
 * observation, then two columns the room writes in.
 */
function DiningRoomTable({ bookings }: { bookings: readonly StaffBooking[] }) {
  return (
    <table className={`${frame["table"]} ${styles["grid"]}`} data-variant="grid">
      <colgroup>
        <col className={styles["tick"]} />
        <col className={styles["name"]} />
        <col className={styles["name"]} />
        <col className={styles["count"]} />
        <col className={styles["count"]} />
        <col className={styles["count"]} />
        <col className={styles["seats"]} />
        <col className={styles["price"]} />
        <col />
        <col className={styles["tableNumber"]} />
        <col className={styles["name"]} />
      </colgroup>
      <thead>
        <tr className={frame["groups"]}>
          <th colSpan={3}>
            <FormattedMessage
              id="staff.print.room.group.customer"
              defaultMessage="Client"
              description="feuille de la salle : en-tête du groupe des colonnes Nom et Classe ou service"
            />
          </th>
          <th colSpan={5} data-align="center">
            <FormattedMessage
              id="staff.print.room.group.booking"
              defaultMessage="Réservation"
              description="feuille de la salle : en-tête du groupe des colonnes Élèves à Prix"
            />
          </th>
          <th>
            <FormattedMessage
              id="staff.print.room.group.information"
              defaultMessage="Informations"
              description="feuille de la salle : en-tête du groupe de la colonne Observation"
            />
          </th>
          <th colSpan={2} data-align="center">
            <FormattedMessage
              id="staff.print.room.group.room"
              defaultMessage="À remplir en salle"
              description="feuille de la salle : en-tête du groupe des colonnes N° table et Chef de rang, laissées vides"
            />
          </th>
        </tr>
        <tr>
          <TickHead>
            <FormattedMessage
              id="staff.print.room.column.arrived"
              defaultMessage="Arrivé"
              description="feuille de la salle : colonne des cases à cocher à l'arrivée"
            />
          </TickHead>
          <th scope="col">
            <FormattedMessage
              id="staff.print.room.column.name"
              defaultMessage="Nom"
              description="feuille de la salle : colonne"
            />
          </th>
          <th scope="col">
            <FormattedMessage
              id="staff.print.room.column.className"
              defaultMessage="Classe ou service"
              description="feuille de la salle : colonne"
            />
          </th>
          <th scope="col" data-align="center">
            <FormattedMessage
              id="staff.print.room.column.students"
              defaultMessage="Élèves"
              description="feuille de la salle : colonne"
            />
          </th>
          <th scope="col" data-align="center">
            <FormattedMessage
              id="staff.print.room.column.staff"
              defaultMessage="Pers."
              description="feuille de la salle : colonne des personnels"
            />
          </th>
          <th scope="col" data-align="center">
            <FormattedMessage
              id="staff.print.room.column.externals"
              defaultMessage="Ext."
              description="feuille de la salle : colonne des extérieurs"
            />
          </th>
          <th scope="col" data-align="center">
            <FormattedMessage
              id="staff.print.room.column.seats"
              defaultMessage="Couverts"
              description="feuille de la salle : colonne"
            />
          </th>
          <th scope="col" data-align="end">
            <FormattedMessage
              id="staff.print.room.column.price"
              defaultMessage="Prix"
              description="feuille de la salle : colonne du montant de la réservation"
            />
          </th>
          <th scope="col">
            <FormattedMessage
              id="staff.print.room.column.observation"
              defaultMessage="Observation"
              description="feuille de la salle : colonne"
            />
          </th>
          <th scope="col" data-align="center">
            <FormattedMessage
              id="staff.print.room.column.tableNumber"
              defaultMessage="N° table"
              description="feuille de la salle : colonne vide, à remplir à la main"
            />
          </th>
          <th scope="col" data-align="center">
            <FormattedMessage
              id="staff.print.room.column.headWaiter"
              defaultMessage="Chef de rang"
              description="feuille de la salle : colonne vide, à remplir à la main"
            />
          </th>
        </tr>
      </thead>
      <tbody>
        {bookings.length === 0 ? (
          <EmptyRow columns={11}>
            <FormattedMessage
              id="staff.print.room.empty"
              defaultMessage="Aucune réservation."
              description="feuille de la salle : aucune réservation active"
            />
          </EmptyRow>
        ) : null}
        {bookings.map((booking) => (
          <tr key={booking.id} className={styles["writable"]}>
            <TickCell />
            <td>
              <PersonName name={booking.name} />
            </td>
            <td>{booking.className}</td>
            <CountCell count={booking.guests.students} />
            <CountCell count={booking.guests.staff} />
            <CountCell count={booking.guests.externals} />
            <td className={styles["seatCount"]} data-align="center">
              {booking.seats}
            </td>
            <td data-align="end">{booking.total > 0 ? formatCents(booking.total) : null}</td>
            <td data-tone={booking.observation === "" ? undefined : "marked"}>
              {booking.observation}
            </td>
            <BlankCell />
            <BlankCell />
          </tr>
        ))}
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
          <MenuInfos service={service} />
        </>
      }
    >
      <KitchenTotals totals={service.totals} />
      <PrintRemarks
        title={intl.formatMessage(observationsTitle, { count: service.totals.observations })}
        empty={
          <FormattedMessage
            id="staff.print.kitchen.noObservation"
            defaultMessage="Aucune observation."
            description="feuille de la cuisine : aucune réservation ne porte d'observation"
          />
        }
        remarks={kitchenObservations(service.bookings).map((booking) => ({
          id: booking.id,
          name: booking.name,
          detail: intl.formatMessage(observationSeats, { seats: booking.seats }),
          text: booking.observation,
        }))}
      />
    </PrintFrame>
  );
}

/** The numbers the kitchen cooks for, large: every seat, then by tier. */
function KitchenTotals({ totals }: { totals: Totals }) {
  const intl = useIntl();
  return (
    <dl className={styles["kitchen"]}>
      <div className={styles["number"]} data-main>
        <dt>{intl.formatMessage(seatsLabel, { count: totals.seats })}</dt>
        <dd>{totals.seats}</dd>
      </div>
      {tiers.map((tier) => (
        <div key={tier.key} className={styles["number"]}>
          <dt>{intl.formatMessage(tier.label, { count: tier.of(totals) })}</dt>
          <dd>{tier.of(totals)}</dd>
        </div>
      ))}
    </dl>
  );
}
