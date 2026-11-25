import { Link } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { capacityClass, remaining } from "@/domain/capacity";
import { accentOf } from "@/features/restaurants/accent";
import type { BookingState } from "@/features/services/service-state";
import type { Service } from "@/features/services/services-query";
import { formatCents } from "@/intl/amounts";
import { formatLongDate, formatParisDayTime } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";

import styles from "@/features/services/AgendaCard.module.css";

const themeText = defineMessage<{ theme: string }>({
  id: "agenda.card.theme",
  defaultMessage: "Thème : {theme}",
  description: "ligne d'un service de l'agenda qui a un thème (« Thème : Automne »)",
});

const pricesText = defineMessage<{ student: string; staff: string; external: string }>({
  id: "agenda.card.prices",
  defaultMessage: "Élève {student} · Personnel {staff} · Extérieur {external}",
  description:
    "prix d'un couvert selon le tarif, sur une ligne d'un service de l'agenda (« Élève 4,95 € · Personnel 6,10 € · Extérieur 9,90 € »)",
});

const seatsLeftText = defineMessage<{ left: number }>({
  id: "agenda.card.seatsLeft",
  defaultMessage: "{left, plural, =0 {Complet} one {# place restante} other {# places restantes}}",
  description:
    "places encore libres d'un service de l'agenda, en toutes lettres ; « Complet » quand il n'en reste pas",
});

const cutoffText = defineMessage<{ cutoff: string }>({
  id: "agenda.card.cutoff",
  defaultMessage: "Réservation jusqu'au {cutoff}",
  description:
    "échéance d'un service de l'agenda ; {cutoff} : jour et heure (« jeudi 26 novembre à 10 h 00 »)",
});

const bookLabel = defineMessage<{ restaurant: string; date: string }>({
  id: "agenda.card.book.label",
  defaultMessage: "Réserver le {date}, {restaurant}",
  description: "nom accessible du lien « Réserver » d'un service de l'agenda",
});

const ownBookingLabel = defineMessage<{ restaurant: string; date: string }>({
  id: "agenda.card.ownBooking.label",
  defaultMessage: "Voir ma réservation du {date}, {restaurant}",
  description: "nom accessible du lien « Voir ma réservation » d'un service de l'agenda",
});

interface AgendaCardProps {
  service: Service;
  restaurantName: string;
  /** Whether whoever looks at the page can book the service now, from `bookingState`. */
  state: BookingState;
  /** The signed-in account holds a booking on the service. */
  booked: boolean;
}

/**
 * A service in the agenda of the home page: what one needs to decide (day, restaurant, menu, prices, seats left,
 * until when) and one action.
 */
export function AgendaCard({ service, restaurantName, state, booked }: AgendaCardProps) {
  const intl = useIntl();
  const { detail } = service;
  const params = { restaurant: service.restaurant, date: service.date };
  const date = formatLongDate(service.date);
  return (
    <article className={styles["card"]} data-accent={accentOf(service.restaurant)}>
      <header>
        <h3 className={styles["date"]}>
          <Link to="/$restaurant/$date" params={params}>
            {date}
          </Link>
        </h3>
        <p className={styles["restaurant"]}>{restaurantName}</p>
      </header>
      {service.theme === "" ? null : (
        <p className={styles["theme"]}>{intl.formatMessage(themeText, { theme: service.theme })}</p>
      )}
      <p className={styles["menu"]}>{detail.menu}</p>
      <p className={styles["facts"]}>
        {intl.formatMessage(pricesText, {
          student: formatCents(detail.prices.student),
          staff: formatCents(detail.prices.staff),
          external: formatCents(detail.prices.external),
        })}
      </p>
      {state === "closed" ? null : (
        <p className={styles["facts"]}>
          {intl.formatMessage(cutoffText, { cutoff: formatParisDayTime(service.closesAt) })}
        </p>
      )}
      <footer className={styles["foot"]}>
        <p
          className={styles["seats"]}
          data-state={capacityClass(detail.capacity, detail.seatsBooked)}
        >
          {intl.formatMessage(seatsLeftText, {
            left: remaining(detail.capacity, detail.seatsBooked),
          })}
        </p>
        <AgendaAction
          state={state}
          booked={booked}
          params={params}
          names={{ restaurant: restaurantName, date }}
        />
      </footer>
    </article>
  );
}

interface AgendaActionProps {
  state: BookingState;
  booked: boolean;
  params: { restaurant: string; date: string };
  /** For the accessible name of the link: every card has the same visible words. */
  names: { restaurant: string; date: string };
}

/** The one action of a card. A full service has none: « Complet », beside it, is the reason. */
function AgendaAction({ state, booked, params, names }: AgendaActionProps) {
  const intl = useIntl();
  if (booked) {
    return (
      <ButtonLink
        to="/$restaurant/$date"
        params={params}
        aria-label={intl.formatMessage(ownBookingLabel, names)}
      >
        <FormattedMessage
          id="agenda.card.ownBooking"
          defaultMessage="Voir ma réservation"
          description="lien d'un service de l'agenda sur lequel le compte a déjà réservé, vers la page du service"
        />
      </ButtonLink>
    );
  }
  if (state === "open") {
    return (
      <ButtonLink
        to="/$restaurant/$date/book"
        params={params}
        variant="primary"
        aria-label={intl.formatMessage(bookLabel, names)}
      >
        <FormattedMessage
          id="agenda.card.book"
          defaultMessage="Réserver"
          description="lien d'un service de l'agenda vers sa page de réservation"
        />
      </ButtonLink>
    );
  }
  if (state === "closed") {
    return (
      <p className={styles["reason"]}>
        <FormattedMessage
          id="agenda.card.closed"
          defaultMessage="Réservations closes"
          description="à la place de « Réserver », sur un service de l'agenda dont l'heure limite est passée"
        />
      </p>
    );
  }
  return null;
}
