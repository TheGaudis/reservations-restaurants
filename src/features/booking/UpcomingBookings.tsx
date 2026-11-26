import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { portionCount } from "@/domain/pricing";
import { isChangeable } from "@/features/booking/booking-state";
import type { MyBooking } from "@/features/booking/bookings-query";
import { ChangeLine } from "@/features/booking/ChangeLine";
import { accentOf } from "@/features/restaurants/accent";
import type { Role } from "@/features/session/me";
import { formatCents } from "@/intl/amounts";
import { formatLongDate } from "@/intl/dates";

import styles from "@/features/booking/UpcomingBookings.module.css";

const orderAmountText = defineMessage<{ portions: number; total: string }>({
  id: "home.bookings.order.amount",
  defaultMessage: "{portions, plural, one {# plat} other {# plats}} · {total} à régler sur place",
  description:
    "plats et montant d'une commande à emporter à venir, sur l'accueil (« 2 plats · 9,00 € à régler sur place »)",
});

const amountText = defineMessage<{ seats: number; total: string }>({
  id: "home.bookings.amount",
  defaultMessage: "{seats, plural, one {# place} other {# places}} · {total} à régler sur place",
  description:
    "places et montant d'une réservation à venir, sur l'accueil (« 1 place · 4,95 € à régler sur place »)",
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
        {booking.detail.mode === "menu"
          ? intl.formatMessage(amountText, {
              seats: booking.detail.seats,
              total: formatCents(booking.total),
            })
          : intl.formatMessage(orderAmountText, {
              portions: portionCount(booking.detail.lines),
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
