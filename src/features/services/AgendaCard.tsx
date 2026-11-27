import { Link } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { accentOf } from "@/features/restaurants/accent";
import { ItemList } from "@/features/services/ItemList";
import { SeatsLeft } from "@/features/services/SeatsLeft";
import {
  cutoffText,
  noItemsText,
  orderCutoffText,
  themeText,
} from "@/features/services/service-messages";
import type { BookingState } from "@/features/services/service-state";
import type { MenuService, Service } from "@/features/services/services-query";
import { formatCents } from "@/intl/amounts";
import { formatLongDate, formatParisDayTime } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";

import styles from "@/features/services/AgendaCard.module.css";

const pricesText = defineMessage<{ student: string; staff: string; external: string }>({
  id: "agenda.card.prices",
  defaultMessage: "Élève {student} · Personnel {staff} · Extérieur {external}",
  description:
    "prix d'un couvert selon le tarif, sur une ligne d'un service de l'agenda (« Élève 4,95 € · Personnel 6,10 € · Extérieur 9,90 € »)",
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

const orderLabel = defineMessage<{ restaurant: string; date: string }>({
  id: "agenda.card.order.label",
  defaultMessage: "Commander le {date}, {restaurant}",
  description: "nom accessible du lien « Commander » d'un jour de plats à emporter de l'agenda",
});

const ownOrderLabel = defineMessage<{ restaurant: string; date: string }>({
  id: "agenda.card.ownOrder.label",
  defaultMessage: "Voir ma commande du {date}, {restaurant}",
  description:
    "nom accessible du lien « Voir ma commande » d'un jour de plats à emporter de l'agenda",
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
  const params = { restaurant: service.restaurant, date: service.date };
  const date = formatLongDate(service.date);
  return (
    <article className={styles["card"]} data-accent={accentOf(service.restaurant)}>
      <header>
        <h3 className={styles["date"]}>
          <Link to="/$restaurant/$date" params={params} className="tap-area">
            {date}
          </Link>
        </h3>
        <p className={styles["restaurant"]}>{restaurantName}</p>
      </header>
      {service.theme === "" ? null : (
        <p className={styles["theme"]}>{intl.formatMessage(themeText, { theme: service.theme })}</p>
      )}
      {service.detail.mode === "menu" ? (
        <MenuOffer detail={service.detail} />
      ) : service.detail.items.length === 0 ? (
        <p className={styles["facts"]}>{intl.formatMessage(noItemsText)}</p>
      ) : (
        <ItemList items={service.detail.items} detail="short" />
      )}
      {state === "closed" ? null : (
        <p className={styles["facts"]}>
          {intl.formatMessage(service.detail.mode === "menu" ? cutoffText : orderCutoffText, {
            cutoff: formatParisDayTime(service.closesAt),
          })}
        </p>
      )}
      <footer className={styles["foot"]}>
        {service.detail.mode === "menu" ? (
          <SeatsLeft detail={service.detail} />
        ) : (
          <p className={styles["reason"]}>
            <FormattedMessage
              id="agenda.card.takeaway"
              defaultMessage="À emporter"
              description="pied de la carte d'un jour de plats à emporter dans l'agenda, à la place des places restantes"
            />
          </p>
        )}
        <AgendaAction
          mode={service.detail.mode}
          state={state}
          booked={booked}
          params={params}
          names={{ restaurant: restaurantName, date }}
          announced={service.detail.mode === "menu" || service.detail.items.length > 0}
        />
      </footer>
    </article>
  );
}

/** The menu of a day eaten on site, and the price of a seat by tier. */
function MenuOffer({ detail }: { detail: MenuService["detail"] }) {
  const intl = useIntl();
  return (
    <>
      <p className={styles["menu"]}>{detail.menu}</p>
      <p className={styles["facts"]}>
        {intl.formatMessage(pricesText, {
          student: formatCents(detail.prices.student),
          staff: formatCents(detail.prices.staff),
          external: formatCents(detail.prices.external),
        })}
      </p>
    </>
  );
}

interface AgendaActionProps {
  mode: Service["detail"]["mode"];
  state: BookingState;
  booked: boolean;
  params: { restaurant: string; date: string };
  /** For the accessible name of the link: every card has the same visible words. */
  names: { restaurant: string; date: string };
  /** The day says what it sells: a menu, or at least one item. */
  announced: boolean;
}

/** The one action of a card. A full service has none: « Complet », beside it, is the reason. */
function AgendaAction({ mode, state, booked, params, names, announced }: AgendaActionProps) {
  const intl = useIntl();
  if (mode === "items") {
    return (
      <OrderAction
        state={state}
        booked={booked}
        params={params}
        names={names}
        announced={announced}
      />
    );
  }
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
        to="/$restaurant/$date"
        params={params}
        variant="primary"
        aria-label={intl.formatMessage(bookLabel, names)}
      >
        <FormattedMessage
          id="agenda.card.book"
          defaultMessage="Réserver"
          description="lien d'un service de l'agenda vers sa page, où l'on réserve"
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

/** The action of a takeaway day: « Commander » to the order page, the account's order, or why one cannot order. */
function OrderAction({ state, booked, params, names, announced }: Omit<AgendaActionProps, "mode">) {
  const intl = useIntl();
  if (booked) {
    return (
      <ButtonLink
        to="/$restaurant/$date"
        params={params}
        aria-label={intl.formatMessage(ownOrderLabel, names)}
      >
        <FormattedMessage
          id="agenda.card.ownOrder"
          defaultMessage="Voir ma commande"
          description="lien d'un jour de plats à emporter de l'agenda sur lequel le compte a commandé, vers la page du jour"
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
        aria-label={intl.formatMessage(orderLabel, names)}
      >
        <FormattedMessage
          id="agenda.card.order"
          defaultMessage="Commander"
          description="lien d'un jour de plats à emporter de l'agenda vers sa page de commande"
        />
      </ButtonLink>
    );
  }
  // A day without items yet has nothing to sell out: its card says the items are to come.
  if (state === "full" && announced) {
    return (
      <p className={styles["reason"]}>
        <FormattedMessage
          id="agenda.card.soldOut"
          defaultMessage="Épuisé"
          description="à la place de « Commander », sur un jour de plats à emporter dont tous les plats sont épuisés"
        />
      </p>
    );
  }
  if (state === "closed") {
    return (
      <p className={styles["reason"]}>
        <FormattedMessage
          id="agenda.card.ordersClosed"
          defaultMessage="Commandes closes"
          description="sur un jour de plats à emporter de l'agenda dont l'heure limite est passée"
        />
      </p>
    );
  }
  return null;
}
