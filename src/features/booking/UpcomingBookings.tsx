import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { upcomingShown } from "@/features/booking/booking-state";
import type { MyBooking } from "@/features/booking/bookings-query";
import { BookingTicketLink, ticketSummary } from "@/features/booking/BookingTicket";
import { needsYear } from "@/features/services/agenda";
import { formatDayLabel, formatShortDate } from "@/intl/dates";

import styles from "@/features/booking/UpcomingBookings.module.css";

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
    "nom accessible du lien d'une réservation à venir, vers la page du service (« jeudi 3 décembre, Aristide : 1 place · 4,95 € sur place »)",
});

const leadText = defineMessage<{ date: string; restaurant: string }>({
  id: "home.bookings.lead",
  defaultMessage: "{date} · {restaurant}",
  description:
    "en tête du ticket d'une réservation à venir sur l'accueil, à la place de « Votre réservation » : sa date et son restaurant (« jeu. 3 déc. · Aristide »)",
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
 * What the account booked, one folded ticket per booking, each a link to its service page: the soonest three, then a link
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
  return (
    <BookingTicketLink
      booking={booking}
      label={intl.formatMessage(bookingLabel, {
        date: formatDayLabel(service.date, withYear),
        restaurant: service.restaurantName,
        what: ticketSummary(intl, booking, "booked"),
      })}
    >
      {intl.formatMessage(leadText, {
        date: withYear ? formatDayLabel(service.date, true) : formatShortDate(service.date),
        restaurant: service.restaurantName,
      })}
    </BookingTicketLink>
  );
}
