import { Link } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { isChangeable } from "@/features/booking/booking-state";
import type { MyBooking } from "@/features/booking/bookings-query";
import { accentOf } from "@/features/restaurants/accent";
import type { Role } from "@/features/session/me";
import { formatCents } from "@/intl/amounts";
import { formatLongDate, formatParisDayTime } from "@/intl/dates";

import styles from "@/features/booking/UpcomingBookings.module.css";

const amountText = defineMessage<{ seats: number; total: string }>({
  id: "home.bookings.amount",
  defaultMessage: "{seats, plural, one {# place} other {# places}} · {total} à régler sur place",
  description:
    "places et montant d'une réservation à venir, sur l'accueil (« 1 place · 4,95 € à régler sur place »)",
});

const changeableUntilText = defineMessage<{ cutoff: string }>({
  id: "home.bookings.changeableUntil",
  defaultMessage: "Modifiable jusqu'au {cutoff}",
  description:
    "jusqu'à quand une réservation à venir peut être modifiée ou annulée ; {cutoff} : jour et heure (« jeudi 26 novembre à 10 h 00 »)",
});

interface UpcomingBookingsProps {
  /** Confirmed bookings of today and later, the soonest first: `splitBookings`. */
  bookings: readonly MyBooking[];
  role: Role;
  /** Paris date and instant fixed by the loader of the route. */
  today: IsoDate;
  now: number;
}

/** The bookings to come of the account, each one a link to its service page. */
export function UpcomingBookings({ bookings, role, today, now }: UpcomingBookingsProps) {
  return (
    <ul className={styles["list"]}>
      {bookings.map((booking) => (
        <li key={booking.id}>
          <BookingLink
            booking={booking}
            changeable={isChangeable(booking, role, today, now)}
            beforeCutoff={now < booking.service.closesAt}
          />
        </li>
      ))}
    </ul>
  );
}

interface BookingLinkProps {
  booking: MyBooking;
  changeable: boolean;
  /** The closing time of the service is still ahead. Staff change a booking after it too. */
  beforeCutoff: boolean;
}

function BookingLink({ booking, changeable, beforeCutoff }: BookingLinkProps) {
  const intl = useIntl();
  const { service } = booking;
  return (
    <Link
      to="/$restaurant/$date"
      params={{ restaurant: service.restaurant, date: service.date }}
      className={styles["card"]}
      data-accent={accentOf(service.restaurant)}
    >
      <span className={styles["date"]}>{formatLongDate(service.date)}</span>
      <span className={styles["restaurant"]}>{service.restaurantName}</span>
      <span className={styles["amount"]}>
        {intl.formatMessage(amountText, {
          seats: booking.detail.seats,
          total: formatCents(booking.total),
        })}
      </span>
      <span className={styles["change"]}>
        <ChangeLine
          changeable={changeable}
          beforeCutoff={beforeCutoff}
          closesAt={service.closesAt}
        />
      </span>
    </Link>
  );
}

interface ChangeLineProps {
  changeable: boolean;
  beforeCutoff: boolean;
  closesAt: number;
}

function ChangeLine({ changeable, beforeCutoff, closesAt }: ChangeLineProps) {
  const intl = useIntl();
  if (!changeable) {
    return (
      <FormattedMessage
        id="home.bookings.fixed"
        defaultMessage="Ne peut plus être modifiée en ligne"
        description="réservation à venir dont l'heure limite est passée, sur l'accueil"
      />
    );
  }
  if (beforeCutoff) {
    return intl.formatMessage(changeableUntilText, { cutoff: formatParisDayTime(closesAt) });
  }
  return (
    <FormattedMessage
      id="home.bookings.changeable"
      defaultMessage="Encore modifiable"
      description="réservation à venir qu'un compte de l'équipe peut encore modifier après l'heure limite, sur l'accueil"
    />
  );
}
