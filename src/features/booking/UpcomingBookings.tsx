import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { portionCount } from "@/domain/pricing";
import { upcomingShown } from "@/features/booking/booking-state";
import type { MyBooking } from "@/features/booking/bookings-query";
import { accentOf } from "@/features/restaurants/accent";
import { needsYear } from "@/features/services/agenda";
import { formatCents } from "@/intl/amounts";
import { formatDayLabel, formatShortDate } from "@/intl/dates";

import styles from "@/features/booking/UpcomingBookings.module.css";

const seatsText = defineMessage<{ seats: number; total: string }>({
  id: "home.bookings.seats",
  defaultMessage: "{seats, plural, one {# place} other {# places}} · {total}",
  description:
    "places et montant d'une réservation à venir, sur une ligne de l'accueil (« 1 place · 4,95 € »)",
});

const portionsText = defineMessage<{ portions: number; total: string }>({
  id: "home.bookings.portions",
  defaultMessage: "{portions, plural, one {# plat} other {# plats}} · {total}",
  description:
    "plats et montant d'une commande à venir, sur une ligne de l'accueil (« 3 plats · 13,50 € »)",
});

const showAllText = defineMessage<{ count: number }>({
  id: "home.bookings.showAll",
  defaultMessage: "Voir les {count, number} autres",
  description:
    "lien sous les premières réservations à venir de l'accueil, qui les montre toutes (« Voir les 4 autres »)",
});

const showFewText = defineMessage({
  id: "home.bookings.showFew",
  defaultMessage: "N'en voir que trois",
  description:
    "lien sous toutes les réservations à venir de l'accueil, qui revient aux trois plus proches",
});

const bookingLabel = defineMessage<{ date: string; restaurant: string; what: string }>({
  id: "home.bookings.label",
  defaultMessage: "{date}, {restaurant} : {what}",
  description:
    "nom accessible du lien d'une réservation à venir, vers la page du service (« jeudi 3 décembre, Aristide : 1 place · 4,95 € »)",
});

interface UpcomingBookingsProps {
  /** Confirmed bookings of today and later, the soonest first: `splitBookings`. */
  bookings: readonly MyBooking[];
  /** Paris date fixed by the loader of the route. */
  today: IsoDate;
  /** All of them asked for, in the URL; otherwise the soonest few. */
  all: boolean;
}

/**
 * What the account booked, one line per booking, each a link to its service page: the soonest three, then a link
 * that shows the rest in place, kept in the URL. The agenda below marks each in its row too.
 */
export function UpcomingBookings({ bookings, today, all }: UpcomingBookingsProps) {
  const intl = useIntl();
  const { shown, hidden } = upcomingShown(bookings, all);
  const folds = all && upcomingShown(bookings, false).hidden > 0;
  return (
    <>
      <ul className={styles["list"]}>
        {shown.map((booking) => (
          <li key={booking.id}>
            <BookingLine booking={booking} today={today} />
          </li>
        ))}
      </ul>
      {hidden > 0 || folds ? (
        <Link
          to="/"
          search={(previous) => ({ ...previous, bookings: folds ? undefined : "all" })}
          replace
          resetScroll={false}
          className={styles["more"]}
        >
          {folds
            ? intl.formatMessage(showFewText)
            : intl.formatMessage(showAllText, { count: hidden })}
        </Link>
      ) : null}
    </>
  );
}

function BookingLine({ booking, today }: { booking: MyBooking; today: IsoDate }) {
  const intl = useIntl();
  const { service } = booking;
  const withYear = needsYear(service.date, today);
  const total = formatCents(booking.total);
  const what =
    booking.detail.mode === "menu"
      ? intl.formatMessage(seatsText, { seats: booking.detail.seats, total })
      : intl.formatMessage(portionsText, { portions: portionCount(booking.detail.lines), total });
  return (
    <Link
      to="/$restaurant/$date"
      params={{ restaurant: service.restaurant, date: service.date }}
      className={styles["line"]}
      data-accent={accentOf(service.restaurant)}
      aria-label={intl.formatMessage(bookingLabel, {
        date: formatDayLabel(service.date, withYear),
        restaurant: service.restaurantName,
        what,
      })}
    >
      <span className={styles["date"]}>
        {withYear ? formatDayLabel(service.date, true) : formatShortDate(service.date)}
      </span>
      <span className={styles["restaurant"]}>{service.restaurantName}</span>
      <span className={styles["amount"]}>{what}</span>
    </Link>
  );
}
