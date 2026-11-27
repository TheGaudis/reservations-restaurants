import { useId, type ReactNode } from "react";
import { defineMessage, useIntl, type IntlShape } from "react-intl";

import { portionCount } from "@/domain/pricing";
import { BookingDetails } from "@/features/booking/BookingDetails";
import { isMenuBooking, isOrder, type MyBooking } from "@/features/booking/bookings-query";
import { OrderDetails } from "@/features/booking/OrderDetails";
import type { TicketKind } from "@/features/booking/service-view";
import { accentOf } from "@/features/restaurants/accent";
import { formatCents } from "@/intl/amounts";
import { focusInView } from "@/ui/focus";
import { ExpandMoreIcon } from "@/ui/icons";

import styles from "@/features/booking/BookingTicket.module.css";

const kindText = defineMessage<{ mode: "menu" | "items" }>({
  id: "booking.ticket.kind",
  defaultMessage: "{mode, select, menu {Votre réservation} other {Votre commande}}",
  description:
    "petit titre du ticket de la réservation du compte (« Votre réservation »), ou de sa commande à emporter",
});
const statusText = defineMessage<{ status: "confirmed" | "cancelled" | "serviceCancelled" }>({
  id: "booking.ticket.status",
  defaultMessage:
    "{status, select, confirmed {Confirmée} cancelled {Annulée} other {Service annulé}}",
  description:
    "état sur le ticket d'une réservation ou d'une commande : active, annulée par le compte, ou dont le service a été annulé par l'équipe",
});
const seatsText = defineMessage<{ seats: number; paid: "yes" | "no"; total: string }>({
  id: "booking.ticket.seats",
  defaultMessage:
    "{seats, plural, one {# place} other {# places}}{paid, select, yes { · {total} sur place} other {}}",
  description:
    "ligne pliée du ticket d'une réservation : ses places, et le montant à régler au restaurant quand elle tient (« 1 place · 4,95 € sur place »)",
});
const portionsText = defineMessage<{ count: number; paid: "yes" | "no"; total: string }>({
  id: "booking.ticket.portions",
  defaultMessage:
    "{count, plural, one {# plat} other {# plats}}{paid, select, yes { · {total} sur place} other {}}",
  description:
    "ligne pliée du ticket d'une commande : ses plats, et le montant à régler au retrait quand elle tient (« 4 plats · 19,00 € sur place »)",
});

/** The word of the chip, from what the ticket shows. */
function statusOf(kind: TicketKind): "confirmed" | "cancelled" | "serviceCancelled" {
  if (kind === "cancelled" || kind === "serviceCancelled") return kind;
  return "confirmed";
}

/** « 1 place · 4,95 € sur place », « 4 plats · 19,00 € sur place »; no amount once there is nothing to pay. */
function ticketSummary(intl: IntlShape, booking: MyBooking, kind: TicketKind): string {
  const paid = kind === "booked" || kind === "fixed" ? "yes" : "no";
  const total = formatCents(booking.total);
  if (isOrder(booking)) {
    return intl.formatMessage(portionsText, {
      count: portionCount(booking.detail.lines),
      paid,
      total,
    });
  }
  return intl.formatMessage(seatsText, {
    seats: isMenuBooking(booking) ? booking.detail.seats : 0,
    paid,
    total,
  });
}

interface BookingTicketProps {
  /** Everything the ticket says comes from the booking and its service, so that a list of bookings can draw it. */
  booking: MyBooking;
  kind: TicketKind;
  open: boolean;
  /** Folds or unfolds it. Without it the ticket is one line that does not unfold. */
  onToggle?: (() => void) | undefined;
  /** Id of the ticket, for the page to give it the focus back: when the change it holds closes. */
  id?: string | undefined;
  /** Takes the focus, and comes into view, when it mounts or this turns true: right after an act. */
  focus?: boolean | undefined;
  /** In place of the lines of the booking: the form that changes it. */
  body?: ReactNode;
  /** Under what it says: until when it can change, or that it cannot; the way to change it, then to cancel it. */
  children?: ReactNode;
}

/**
 * The account's booking or order as a ticket above the service it is for. Folded, one line: what it is, its state,
 * its seats or dishes and amount; the whole line unfolds it. Unfolded, past a perforation: its lines, what to pay,
 * then `children`. The date and the restaurant are the service's, said by the card below.
 */
export function BookingTicket({
  booking,
  kind,
  open,
  onToggle,
  focus = false,
  id: ticketId,
  body,
  children,
}: BookingTicketProps) {
  const intl = useIntl();
  const id = useId();
  const headId = `${id}-head`;
  const kindId = `${id}-kind`;
  const foldId = `${id}-fold`;
  const status = statusOf(kind);
  const line = (
    <>
      <span id={kindId} className={`kicker ${styles["kind"]}`}>
        {intl.formatMessage(kindText, { mode: booking.detail.mode })}
      </span>
      <span className={styles["chip"]} data-status={status}>
        {intl.formatMessage(statusText, { status })}
      </span>
      <span className={styles["summary"]}>{ticketSummary(intl, booking, kind)}</span>
    </>
  );
  return (
    <section
      id={ticketId}
      ref={focus ? focusInView : undefined}
      tabIndex={-1}
      className={styles["ticket"]}
      data-accent={accentOf(booking.service.restaurant)}
      data-status={status}
      data-open={open || undefined}
      aria-labelledby={kindId}
    >
      <h2 id={headId} className={styles["head"]}>
        {onToggle === undefined ? (
          <span className={styles["line"]}>{line}</span>
        ) : (
          <button
            type="button"
            className={styles["line"]}
            aria-expanded={open}
            aria-controls={foldId}
            onClick={onToggle}
          >
            {line}
            <ExpandMoreIcon className={styles["chevron"]} />
          </button>
        )}
      </h2>
      <div id={foldId} className={styles["fold"]} data-open={open || undefined} inert={!open}>
        <div className={styles["inner"]}>
          <div className={styles["body"]}>
            {body ?? <TicketBody booking={booking} kind={kind} />}
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}

const serviceCancelledText = defineMessage<{ mode: "menu" | "items" }>({
  id: "booking.ticket.serviceCancelled",
  defaultMessage:
    "{mode, select, menu {Le restaurant a annulé ce service, et votre réservation avec lui : vous n''avez rien à régler.} other {Le restaurant a annulé ce jour, et votre commande avec lui : vous n''avez rien à régler.}}",
  description:
    "ticket d'une réservation ou d'une commande dont le service a été annulé par l'équipe",
});
const cancelledText = defineMessage<{ mode: "menu" | "items" }>({
  id: "booking.ticket.cancelled",
  defaultMessage:
    "{mode, select, menu {Votre réservation est annulée. Vous pouvez réserver de nouveau tant que les réservations sont ouvertes.} other {Votre commande est annulée. Vous pouvez commander de nouveau tant que les commandes sont ouvertes.}}",
  description:
    "ticket d'une réservation ou d'une commande que le compte vient d'annuler, tant que la page reste ouverte",
});

/** What the ticket holds: the lines of a booking that stands, or why it no longer does. */
function TicketBody({ booking, kind }: { booking: MyBooking; kind: TicketKind }) {
  const intl = useIntl();
  const mode = booking.detail.mode;
  if (kind === "serviceCancelled") {
    return <p className={styles["text"]}>{intl.formatMessage(serviceCancelledText, { mode })}</p>;
  }
  if (kind === "cancelled") {
    return <p className={styles["text"]}>{intl.formatMessage(cancelledText, { mode })}</p>;
  }
  if (isOrder(booking)) return <OrderDetails order={booking} />;
  return isMenuBooking(booking) ? <BookingDetails booking={booking} /> : null;
}
