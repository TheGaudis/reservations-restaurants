import type { ReactNode } from "react";
import { defineMessage, useIntl } from "react-intl";

import { BookingTicket } from "@/features/booking/BookingTicket";
import { CancelBooking } from "@/features/booking/CancelBooking";
import { ChangeLine } from "@/features/booking/ChangeLine";
import type { Ticket } from "@/features/booking/service-view";
import { bookingsClosedText, ordersClosedText } from "@/features/services/service-messages";
import { formatParisDayTime } from "@/intl/dates";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/booking/BookingTicket.module.css";

const fixedHelp = defineMessage<{ mode: "menu" | "items" }>({
  id: "booking.ticket.fixed.help",
  defaultMessage:
    "{mode, select, menu {Un empêchement ou un invité de plus ? Prévenez l''équipe du restaurant : elle peut encore modifier votre réservation.} other {Un empêchement ? Prévenez l''équipe du restaurant : elle peut encore modifier votre commande.}}",
  description:
    "au bas du ticket d'une réservation ou d'une commande, après « Les réservations (commandes) en ligne sont closes depuis le … » : elle ne change plus en ligne",
});

interface ServiceTicketProps {
  ticket: Ticket;
  open: boolean;
  /** Folds or unfolds it; none while the booking is changed. */
  onToggle: (() => void) | undefined;
  focus: boolean;
  /** Id of the ticket, for the page to give it the focus back. */
  id: string;
  /** The closing time of the service is still ahead: staff change a booking after it too. */
  beforeCutoff: boolean;
  /** The day of the service is over: nobody changes the booking any more. */
  pastDay: boolean;
  /** The link that opens the change of a booking that can change. */
  change: ReactNode;
  /** In place of what the booking holds: the form that changes it. */
  body?: ReactNode;
  cancelling: boolean;
  onCancel: () => void;
}

/**
 * The ticket of the account's booking on its service page, with what the page lets one do with it: until when it
 * can change, the link that changes it and, apart at its foot, cancelling; or, past its cutoff, whom to tell.
 */
export function ServiceTicket({
  ticket,
  open,
  onToggle,
  focus,
  id,
  beforeCutoff,
  pastDay,
  change,
  body,
  cancelling,
  onCancel,
}: ServiceTicketProps) {
  const intl = useIntl();
  const { booking, kind } = ticket;
  const mode = booking.detail.mode;
  const { closesAt } = booking.service;
  let foot: ReactNode = null;
  if (kind === "booked" && body === undefined) {
    foot = (
      <>
        <p className={styles["note"]}>
          <ChangeLine changeable beforeCutoff={beforeCutoff} closesAt={closesAt} />
        </p>
        <Actions>{change}</Actions>
        <CancelBooking
          what={mode === "menu" ? "booking" : "order"}
          busy={cancelling}
          onConfirm={onCancel}
        />
      </>
    );
  } else if (kind === "fixed" && !pastDay) {
    foot = (
      <p className={styles["note"]}>
        {intl.formatMessage(mode === "menu" ? bookingsClosedText : ordersClosedText, {
          cutoff: formatParisDayTime(closesAt),
        })}{" "}
        {intl.formatMessage(fixedHelp, { mode })}
      </p>
    );
  }
  return (
    <BookingTicket
      booking={booking}
      kind={kind}
      open={open}
      onToggle={onToggle}
      focus={focus}
      id={id}
      body={body}
    >
      {foot}
    </BookingTicket>
  );
}
