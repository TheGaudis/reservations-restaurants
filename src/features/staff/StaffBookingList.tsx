import { defineMessage, FormattedMessage, useIntl, type IntlShape } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import type { StaffBooking } from "@/features/staff/staff-service-query";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { ConfirmButton } from "@/ui/button/ConfirmButton";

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
const cancelDetail = defineMessage<{ name: string }>({
  id: "staff.bookings.cancel.confirm",
  defaultMessage: "Annuler la réservation de {name} ?",
  description:
    "liste des réservations côté équipe : ce que confirme le second appui sur « Annuler », avec le nom de la personne",
});
const editLabel = defineMessage<{ name: string }>({
  id: "staff.bookings.edit.label",
  defaultMessage: "Modifier la réservation de {name}",
  description:
    "liste des réservations côté équipe : nom accessible du lien « Modifier » d'une ligne",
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

/** What a list of an open service lets staff do with each active booking. */
interface BookingActions {
  restaurant: string;
  date: IsoDate;
  onCancel: (booking: StaffBooking, name: string) => void;
  /** The booking whose cancellation is being sent. */
  cancelling: StaffBooking["id"] | null;
}

interface BookingRowProps {
  booking: StaffBooking;
  actions: BookingActions | null;
}

function BookingRow({ booking, actions }: BookingRowProps) {
  const intl = useIntl();
  const name = booking.name ?? intl.formatMessage(removedAccount);
  return (
    <li className={styles["row"]}>
      <div className={styles["who"]}>
        <span className={styles["name"]} data-missing={booking.name === null || undefined}>
          {name}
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
      {actions === null ? null : (
        <div className={styles["actions"]}>
          <ButtonLink
            to="/staff/$restaurant/$date/bookings/$bookingId"
            params={{ restaurant: actions.restaurant, date: actions.date, bookingId: booking.id }}
            size="small"
            aria-label={intl.formatMessage(editLabel, { name })}
          >
            <FormattedMessage
              id="staff.bookings.edit"
              defaultMessage="Modifier"
              description="liste des réservations côté équipe : lien vers la modification d'une réservation"
            />
          </ButtonLink>
          <ConfirmButton
            size="small"
            detail={intl.formatMessage(cancelDetail, { name })}
            showDetail
            busy={actions.cancelling === booking.id}
            onConfirm={() => {
              actions.onCancel(booking, name);
            }}
          >
            <FormattedMessage
              id="staff.bookings.cancel"
              defaultMessage="Annuler"
              description="liste des réservations côté équipe : bouton qui annule une réservation, à confirmer d'un second appui"
            />
          </ConfirmButton>
        </div>
      )}
    </li>
  );
}

interface StaffBookingListProps {
  bookings: readonly StaffBooking[];
  /** Edit and cancel on each active booking; `null` for a cancelled service. */
  actions?: BookingActions | null | undefined;
}

/**
 * The bookings of a service for the dining room, by name, observations inline, each with « Modifier » and
 * « Annuler » when `actions` are given; the cancelled ones folded away.
 */
export function StaffBookingList({ bookings, actions = null }: StaffBookingListProps) {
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
            <BookingRow key={booking.id} booking={booking} actions={actions} />
          ))}
        </ul>
      )}
      {cancelled.length === 0 ? null : (
        <details className={styles["cancelled"]}>
          <summary>{intl.formatMessage(cancelledSummary, { count: cancelled.length })}</summary>
          <ul className={styles["list"]}>
            {cancelled.map((booking) => (
              <BookingRow key={booking.id} booking={booking} actions={null} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
