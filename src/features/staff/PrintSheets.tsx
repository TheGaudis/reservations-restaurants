import type { ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl, type MessageDescriptor } from "react-intl";

import { diningRoomRows, kitchenObservations } from "@/features/staff/print-sheets";
import type { StaffBooking, MenuStaffService } from "@/features/staff/staff-service-query";
import { formatLongDate, formatParisDayTime } from "@/intl/dates";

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
export const sheetKicker = defineMessage<{ sheet: string; restaurant: string }>({
  id: "staff.print.kicker",
  defaultMessage: "{sheet} · {restaurant}",
  description: "feuilles imprimées : surtitre (« Salle · Restaurant Pédagogique »)",
});
const seatsBooked = defineMessage<{ seats: number; capacity: number }>({
  id: "staff.print.seatsBooked",
  defaultMessage:
    "{seats, number} / {capacity, number} {seats, plural, one {couvert réservé} other {couverts réservés}}",
  description:
    "feuilles imprimées : couverts réservés sur la capacité (« 22 / 30 couverts réservés »)",
});
const tiers = defineMessage<{ students: number; staff: number; externals: number }>({
  id: "staff.print.tiers",
  defaultMessage:
    "{students, plural, one {# élève} other {# élèves}} · {staff, plural, one {# personnel} other {# personnels}} · {externals, plural, one {# extérieur} other {# extérieurs}}",
  description:
    "feuilles imprimées : couverts par tarif (« 12 élèves · 6 personnels · 4 extérieurs »)",
});
export const printedAtText = defineMessage<{ when: string }>({
  id: "staff.print.printedAt",
  defaultMessage: "Imprimé le {when}",
  description:
    "feuilles imprimées : quand elles l'ont été (« Imprimé le jeudi 26 novembre à 14 h 05 »)",
});
const toTick = defineMessage({
  id: "staff.print.room.toTick",
  defaultMessage: "À cocher",
  description: "feuille de la salle : texte masqué de la case à cocher de chaque réservation",
});
const removedAccount = defineMessage({
  id: "staff.print.removedAccount",
  defaultMessage: "Compte supprimé",
  description: "feuilles imprimées : à la place du nom, quand le compte n'existe plus",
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

interface PrintSheetsProps {
  restaurantName: string;
  service: MenuStaffService;
  /** When the page was loaded, from its loader. */
  printedAt: number;
}

/**
 * The two printed sheets of a `menu` service, each on its own page: the dining room's list to tick, by name, and
 * the kitchen's totals with the observations gathered. On screen, a preview of the paper.
 */
export function PrintSheets({ restaurantName, service, printedAt }: PrintSheetsProps) {
  return (
    <div className={styles["sheets"]}>
      <Sheet
        name={diningRoom}
        restaurantName={restaurantName}
        service={service}
        printedAt={printedAt}
      >
        <DiningRoomTable bookings={diningRoomRows(service.bookings)} />
      </Sheet>
      <Sheet name={kitchen} restaurantName={restaurantName} service={service} printedAt={printedAt}>
        <KitchenTotals totals={service.totals} />
        <KitchenObservations bookings={kitchenObservations(service.bookings)} />
      </Sheet>
    </div>
  );
}

interface SheetProps extends PrintSheetsProps {
  name: MessageDescriptor;
  children: ReactNode;
}

/** One page: what the service is, its totals and when it was printed, then what the sheet is for. */
function Sheet({ name, restaurantName, service, printedAt, children }: SheetProps) {
  const intl = useIntl();
  const kicker = intl.formatMessage(sheetKicker, {
    sheet: intl.formatMessage(name),
    restaurant: restaurantName,
  });
  return (
    <section className={styles["sheet"]} aria-label={kicker}>
      <header className={styles["head"]}>
        <div className={styles["service"]}>
          <p className={styles["kicker"]}>{kicker}</p>
          <h2 className={styles["date"]}>{formatLongDate(service.date)}</h2>
          {service.theme === "" ? null : <p className={styles["theme"]}>{service.theme}</p>}
          <p className={styles["menu"]}>{service.detail.menu}</p>
        </div>
        <div className={styles["counts"]}>
          <p className={styles["booked"]}>
            {intl.formatMessage(seatsBooked, {
              seats: service.totals.seats,
              capacity: service.detail.capacity,
            })}
          </p>
          <p className={styles["tiers"]}>{intl.formatMessage(tiers, service.totals.guests)}</p>
          <p className={styles["printed"]}>
            {intl.formatMessage(printedAtText, { when: formatParisDayTime(printedAt) })}
          </p>
        </div>
      </header>
      {children}
    </section>
  );
}

/** A count of a tier; nobody at that tier shows a light dash, so the numbers stand out. */
function CountCell({ count }: { count: number }) {
  return (
    <td className={styles["count"]} data-empty={count === 0 || undefined}>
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

/** The dining room's list: a box to tick on arrival, the name, the seats by tier, the observation. */
function DiningRoomTable({ bookings }: { bookings: readonly StaffBooking[] }) {
  const intl = useIntl();
  return (
    <table className={styles["table"]}>
      <thead>
        <tr>
          <th scope="col" className={styles["tick"]}>
            <span className="visually-hidden">
              <FormattedMessage
                id="staff.print.room.column.arrived"
                defaultMessage="Arrivé"
                description="feuille de la salle : colonne des cases à cocher à l'arrivée"
              />
            </span>
          </th>
          <th scope="col">
            <FormattedMessage
              id="staff.print.room.column.name"
              defaultMessage="Nom"
              description="feuille de la salle : colonne"
            />
          </th>
          <th scope="col" className={styles["count"]}>
            <FormattedMessage
              id="staff.print.room.column.seats"
              defaultMessage="Couverts"
              description="feuille de la salle : colonne"
            />
          </th>
          <th scope="col" className={styles["count"]}>
            <FormattedMessage
              id="staff.print.room.column.students"
              defaultMessage="Élèves"
              description="feuille de la salle : colonne"
            />
          </th>
          <th scope="col" className={styles["count"]}>
            <FormattedMessage
              id="staff.print.room.column.staff"
              defaultMessage="Pers."
              description="feuille de la salle : colonne des personnels"
            />
          </th>
          <th scope="col" className={styles["count"]}>
            <FormattedMessage
              id="staff.print.room.column.externals"
              defaultMessage="Ext."
              description="feuille de la salle : colonne des extérieurs"
            />
          </th>
          <th scope="col">
            <FormattedMessage
              id="staff.print.room.column.observation"
              defaultMessage="Observation"
              description="feuille de la salle : colonne"
            />
          </th>
        </tr>
      </thead>
      <tbody>
        {bookings.length === 0 ? (
          <tr>
            <td colSpan={7} className={styles["none"]}>
              <FormattedMessage
                id="staff.print.room.empty"
                defaultMessage="Aucune réservation."
                description="feuille de la salle : aucune réservation active"
              />
            </td>
          </tr>
        ) : null}
        {bookings.map((booking) => (
          <tr key={booking.id}>
            <td className={styles["tick"]}>
              <span className={styles["box"]} aria-hidden="true" />
              <span className="visually-hidden">{intl.formatMessage(toTick)}</span>
            </td>
            <td className={styles["name"]}>
              <span data-missing={booking.name === null || undefined}>
                {booking.name ?? intl.formatMessage(removedAccount)}
              </span>
              {booking.className === null ? null : (
                <span className={styles["class"]}>{booking.className}</span>
              )}
            </td>
            <td className={styles["count"]} data-strong>
              {booking.seats}
            </td>
            <CountCell count={booking.guests.students} />
            <CountCell count={booking.guests.staff} />
            <CountCell count={booking.guests.externals} />
            <td className={styles["observation"]}>{booking.observation}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const kitchenCounts = [
  {
    key: "seats",
    of: (totals: MenuStaffService["totals"]) => totals.seats,
    label: defineMessage<{ count: number }>({
      id: "staff.print.kitchen.seats",
      defaultMessage: "{count, plural, one {couvert} other {couverts}}",
      description: "feuille de la cuisine : sous le nombre total de couverts",
    }),
  },
  {
    key: "students",
    of: (totals: MenuStaffService["totals"]) => totals.guests.students,
    label: defineMessage<{ count: number }>({
      id: "staff.print.kitchen.students",
      defaultMessage: "{count, plural, one {élève} other {élèves}}",
      description: "feuille de la cuisine : sous le nombre de couverts au tarif élève",
    }),
  },
  {
    key: "staff",
    of: (totals: MenuStaffService["totals"]) => totals.guests.staff,
    label: defineMessage<{ count: number }>({
      id: "staff.print.kitchen.staff",
      defaultMessage: "{count, plural, one {personnel} other {personnels}}",
      description: "feuille de la cuisine : sous le nombre de couverts au tarif personnel",
    }),
  },
  {
    key: "externals",
    of: (totals: MenuStaffService["totals"]) => totals.guests.externals,
    label: defineMessage<{ count: number }>({
      id: "staff.print.kitchen.externals",
      defaultMessage: "{count, plural, one {extérieur} other {extérieurs}}",
      description: "feuille de la cuisine : sous le nombre de couverts au tarif extérieur",
    }),
  },
] as const;

/** The numbers the kitchen cooks for, large: every seat, then by tier. */
function KitchenTotals({ totals }: { totals: MenuStaffService["totals"] }) {
  const intl = useIntl();
  return (
    <dl className={styles["kitchen"]}>
      {kitchenCounts.map(({ key, of, label }) => {
        const count = of(totals);
        return (
          <div key={key} className={styles["total"]} data-main={key === "seats" || undefined}>
            <dt className={styles["label"]}>{intl.formatMessage(label, { count })}</dt>
            <dd className={styles["number"]}>{count}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** The observations of the bookings, with whose they are and how many seats they concern. */
function KitchenObservations({ bookings }: { bookings: readonly StaffBooking[] }) {
  const intl = useIntl();
  return (
    <div className={styles["observations"]}>
      <h3 className={styles["subtitle"]}>
        {intl.formatMessage(observationsTitle, { count: bookings.length })}
      </h3>
      {bookings.length === 0 ? (
        <p className={styles["none"]}>
          <FormattedMessage
            id="staff.print.kitchen.noObservation"
            defaultMessage="Aucune observation."
            description="feuille de la cuisine : aucune réservation ne porte d'observation"
          />
        </p>
      ) : (
        <ul className={styles["list"]}>
          {bookings.map((booking) => (
            <li key={booking.id} className={styles["item"]}>
              <span className={styles["who"]}>
                {booking.name ?? intl.formatMessage(removedAccount)}
              </span>
              <span className={styles["class"]}>
                {intl.formatMessage(observationSeats, { seats: booking.seats })}
              </span>
              <span className={styles["observation"]}>{booking.observation}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
