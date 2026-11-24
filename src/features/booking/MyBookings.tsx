import { Link } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import {
  bookingStatus,
  isChangeable,
  splitBookings,
  type BookingStatus,
} from "@/features/booking/booking-state";
import type { MyBooking } from "@/features/booking/bookings-query";
import type { Role } from "@/features/session/me";
import { formatCents, seatsAndTotalText } from "@/intl/amounts";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";

import styles from "@/features/booking/MyBookings.module.css";

const editLabel = defineMessage<{ restaurant: string; date: string }>({
  id: "me.bookings.edit.label",
  defaultMessage: "Modifier la réservation du {date}, {restaurant}",
  description: "nom accessible du lien « Modifier » d'une réservation de la liste du compte",
});

function StatusWord({ status }: { status: BookingStatus }) {
  switch (status) {
    case "cancelled": {
      return (
        <FormattedMessage
          id="me.bookings.status.cancelled"
          defaultMessage="Annulée"
          description="état d'une réservation annulée, dans la liste du compte"
        />
      );
    }
    case "serviceCancelled": {
      return (
        <FormattedMessage
          id="me.bookings.status.serviceCancelled"
          defaultMessage="Service annulé"
          description="état d'une réservation dont le service a été annulé par l'équipe, dans la liste du compte"
        />
      );
    }
    default: {
      return (
        <FormattedMessage
          id="me.bookings.status.confirmed"
          defaultMessage="Confirmée"
          description="état d'une réservation active, dans la liste du compte"
        />
      );
    }
  }
}

/** « 3 couverts — 16,00 € » for a menu; the amount alone for an order of items. */
function amountText(booking: MyBooking): string {
  if (booking.detail.mode === "menu") {
    return seatsAndTotalText(booking.detail.seats, booking.total);
  }
  return booking.total === null ? "" : formatCents(booking.total);
}

interface RowProps {
  booking: MyBooking;
  /** The booking can still change: the row links to its booking page. */
  changeable: boolean;
}

function BookingRow({ booking, changeable }: RowProps) {
  const intl = useIntl();
  const { service } = booking;
  const params = { restaurant: service.restaurant, date: service.date };
  const status = bookingStatus(booking);
  const amount = amountText(booking);
  return (
    <li className={styles["row"]}>
      <div className={styles["line"]}>
        <p className={styles["what"]}>
          <b className={styles["name"]}>{service.restaurantName}</b>
          <Link to="/$restaurant/$date" params={params} className={styles["date"]}>
            {formatLongDate(service.date)}
          </Link>
        </p>
        <p className={styles["detail"]}>
          {amount === "" ? null : <span>{amount}</span>}
          <span className={styles["status"]} data-status={status}>
            <StatusWord status={status} />
          </span>
        </p>
      </div>
      {changeable ? (
        <ButtonLink
          to="/$restaurant/$date/book"
          params={params}
          size="small"
          aria-label={intl.formatMessage(editLabel, {
            restaurant: service.restaurantName,
            date: formatLongDate(service.date),
          })}
        >
          <FormattedMessage
            id="me.bookings.edit"
            defaultMessage="Modifier"
            description="lien d'une réservation à venir de la liste du compte vers sa page de réservation"
          />
        </ButtonLink>
      ) : null}
    </li>
  );
}

interface MyBookingsProps {
  bookings: readonly MyBooking[];
  role: Role;
  /** Paris date and instant fixed by the loader of the route. */
  today: IsoDate;
  now: number;
}

/** The bookings of the account: the confirmed ones to come, then the past and cancelled ones. */
export function MyBookings({ bookings, role, today, now }: MyBookingsProps) {
  const { upcoming, others } = splitBookings(bookings, today);
  return (
    <>
      {upcoming.length === 0 ? (
        <div className={styles["empty"]}>
          <p>
            <FormattedMessage
              id="me.bookings.empty"
              defaultMessage="Vous n'avez aucune réservation à venir."
              description="liste des réservations du compte quand aucune n'est à venir"
            />
          </p>
          <ButtonLink to="/" size="small">
            <FormattedMessage
              id="me.bookings.empty.link"
              defaultMessage="Voir les prochains services"
              description="lien de la liste vide des réservations du compte vers l'accueil"
            />
          </ButtonLink>
        </div>
      ) : (
        <ul className={styles["list"]}>
          {upcoming.map((booking) => (
            <BookingRow
              key={booking.id}
              booking={booking}
              changeable={isChangeable(booking, role, today, now)}
            />
          ))}
        </ul>
      )}
      {others.length === 0 ? null : (
        <>
          <h3 className={`kicker ${styles["subtitle"]}`}>
            <FormattedMessage
              id="me.bookings.others"
              defaultMessage="Passées et annulées"
              description="titre de la liste des réservations passées ou annulées du compte"
            />
          </h3>
          <ul className={styles["list"]} data-past>
            {others.map((booking) => (
              <BookingRow key={booking.id} booking={booking} changeable={false} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}
