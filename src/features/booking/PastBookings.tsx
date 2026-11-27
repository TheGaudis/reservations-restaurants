import { Link } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { portionCount } from "@/domain/pricing";
import {
  bookingStatus,
  pastPage,
  splitBookings,
  type BookingStatus,
} from "@/features/booking/booking-state";
import type { MyBooking } from "@/features/booking/bookings-query";
import { portionsAndTotalText, seatsAndTotalText } from "@/intl/amounts";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/booking/PastBookings.module.css";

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

function BookingRow({ booking }: { booking: MyBooking }) {
  const { service } = booking;
  const status = bookingStatus(booking);
  const amount =
    booking.detail.mode === "menu"
      ? seatsAndTotalText(booking.detail.seats, booking.total)
      : portionsAndTotalText(portionCount(booking.detail.lines), booking.total);
  return (
    <li className={styles["row"]}>
      <p className={styles["what"]}>
        <b className={styles["name"]}>{service.restaurantName}</b>
        <Link
          to="/$restaurant/$date"
          params={{ restaurant: service.restaurant, date: service.date }}
          className={`${styles["date"]} tap-area`}
        >
          {formatLongDate(service.date)}
        </Link>
      </p>
      <p className={styles["detail"]}>
        {amount === "" ? null : <span>{amount}</span>}
        <span className={styles["status"]} data-status={status}>
          <StatusWord status={status} />
        </span>
      </p>
    </li>
  );
}

interface PastBookingsProps {
  bookings: readonly MyBooking[];
  /** Paris date fixed by the loader of the route. */
  today: IsoDate;
  /** How many to show, from the URL: `pastPage`. */
  asked: number | undefined;
}

/**
 * The past and cancelled bookings of the account, the most recent first, by steps: « Voir les plus anciennes » is a
 * link that asks the URL for more. Those to come are on the home page. The list is the account's own and comes
 * whole: it is cut here.
 */
export function PastBookings({ bookings, today, asked }: PastBookingsProps) {
  const { others } = splitBookings(bookings, today);
  const { shown, more } = pastPage(asked, others.length);
  if (others.length === 0) {
    return (
      <p className={styles["empty"]}>
        <FormattedMessage
          id="me.past.empty"
          defaultMessage="Aucune réservation passée ou annulée."
          description="liste des réservations passées ou annulées du compte, quand il n'y en a aucune"
        />
      </p>
    );
  }
  return (
    <>
      <ul className={styles["list"]}>
        {others.slice(0, shown).map((booking) => (
          <BookingRow key={booking.id} booking={booking} />
        ))}
      </ul>
      {more === null ? null : (
        <Actions>
          <ButtonLink to="/me" search={{ past: more }} resetScroll={false}>
            <FormattedMessage
              id="me.past.more"
              defaultMessage="Voir les plus anciennes"
              description="lien sous la liste des réservations passées du compte, qui en montre d'autres, plus anciennes"
            />
          </ButtonLink>
        </Actions>
      )}
    </>
  );
}
