import { defineMessage, FormattedMessage, useIntl, type IntlShape } from "react-intl";

import type { StaffBooking } from "@/features/staff/staff-service-query";

import styles from "@/features/staff/StaffBookingList.module.css";

const seatsText = defineMessage<{ seats: number }>({
  id: "staff.bookings.seats",
  defaultMessage: "{seats, plural, one {# couvert} other {# couverts}}",
  description: "liste des réservations côté équipe : couverts d'une réservation",
});
const studentsText = defineMessage<{ count: number }>({
  id: "staff.bookings.students",
  defaultMessage: "{count, plural, one {# élève} other {# élèves}}",
  description: "liste des réservations côté équipe : couverts au tarif élève d'une réservation",
});
const staffText = defineMessage<{ count: number }>({
  id: "staff.bookings.staff",
  defaultMessage: "{count, plural, one {# personnel} other {# personnels}}",
  description: "liste des réservations côté équipe : couverts au tarif personnel d'une réservation",
});
const externalsText = defineMessage<{ count: number }>({
  id: "staff.bookings.externals",
  defaultMessage: "{count, plural, one {# extérieur} other {# extérieurs}}",
  description: "liste des réservations côté équipe : couverts au tarif extérieur d'une réservation",
});
const cancelledSummary = defineMessage<{ count: number }>({
  id: "staff.bookings.cancelled",
  defaultMessage: "{count, plural, one {# réservation annulée} other {# réservations annulées}}",
  description: "liste des réservations côté équipe : titre repliable des réservations annulées",
});
const removedAccount = defineMessage({
  id: "staff.bookings.removedAccount",
  defaultMessage: "Compte supprimé",
  description:
    "liste des réservations côté équipe : à la place du nom, quand le compte n'existe plus",
});

/** « 2 élèves · 1 personnel »: the tiers that hold seats. */
function guestsText(intl: IntlShape, guests: StaffBooking["guests"]): string {
  return [
    [studentsText, guests.students] as const,
    [staffText, guests.staff] as const,
    [externalsText, guests.externals] as const,
  ]
    .filter(([, count]) => count > 0)
    .map(([message, count]) => intl.formatMessage(message, { count }))
    .join(" · ");
}

function BookingRow({ booking }: { booking: StaffBooking }) {
  const intl = useIntl();
  return (
    <li className={styles["row"]}>
      <div className={styles["who"]}>
        <span className={styles["name"]} data-missing={booking.name === null || undefined}>
          {booking.name ?? intl.formatMessage(removedAccount)}
        </span>
        {booking.className === null ? null : (
          <span className={styles["class"]}>{booking.className}</span>
        )}
      </div>
      <div className={styles["seats"]}>
        <span className={styles["count"]}>
          {intl.formatMessage(seatsText, { seats: booking.seats })}
        </span>
        <span className={styles["guests"]}>{guestsText(intl, booking.guests)}</span>
      </div>
      {booking.observation === "" ? null : (
        <p className={styles["observation"]}>{booking.observation}</p>
      )}
    </li>
  );
}

/** The bookings of a service for the dining room, by name, observations inline; the cancelled ones folded away. */
export function StaffBookingList({ bookings }: { bookings: readonly StaffBooking[] }) {
  const intl = useIntl();
  const active = bookings.filter((booking) => booking.status === "active");
  const cancelled = bookings.filter((booking) => booking.status === "cancelled");
  return (
    <div className={styles["bookings"]}>
      {active.length === 0 ? (
        <p className={styles["empty"]}>
          <FormattedMessage
            id="staff.bookings.empty"
            defaultMessage="Aucune réservation pour l'instant."
            description="liste des réservations côté équipe : aucune réservation active"
          />
        </p>
      ) : (
        <ul className={styles["list"]}>
          {active.map((booking) => (
            <BookingRow key={booking.id} booking={booking} />
          ))}
        </ul>
      )}
      {cancelled.length === 0 ? null : (
        <details className={styles["cancelled"]}>
          <summary>{intl.formatMessage(cancelledSummary, { count: cancelled.length })}</summary>
          <ul className={styles["list"]}>
            {cancelled.map((booking) => (
              <BookingRow key={booking.id} booking={booking} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
