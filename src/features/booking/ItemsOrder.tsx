import { useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { BookingBlockState } from "@/features/booking/booking-state";
import { ordersClosedText } from "@/features/services/service-messages";
import type { ItemsService } from "@/features/services/services-query";
import { formatParisDayTime } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/booking/MenuBooking.module.css";

const closedHelp = defineMessage({
  id: "order.unavailable.closed",
  defaultMessage: "Pour commander encore, adressez-vous à l'équipe du restaurant.",
  description:
    "après « Les commandes en ligne sont closes depuis le … », pour qui n'a pas commandé",
});

interface ItemsOrderProps {
  service: ItemsService;
  /** `bookingBlockState` for the account. */
  state: BookingBlockState;
}

/**
 * Under the list of a takeaway day that is not an order form: the way to sign in, or why one cannot order. Nothing
 * while the list is the form, nor once ordered: the ticket above is the order.
 */
export function ItemsOrder({ service, state }: ItemsOrderProps) {
  switch (state) {
    case "signIn": {
      return <SignInToOrder />;
    }
    case "book":
    case "booked": {
      return null;
    }
    default: {
      // A day without items yet says so above, with its items.
      if (state === "full" && service.detail.items.length === 0) return null;
      return (
        <div className={styles["block"]}>
          <Note tone="warning">
            <UnavailableText state={state} closesAt={service.closesAt} />
          </Note>
        </div>
      );
    }
  }
}

function SignInToOrder() {
  // Path and search of this page, for the sign-in page to come back to.
  const here = useLocation({ select: (location) => location.href });
  return (
    <div className={styles["block"]}>
      <Actions>
        <ButtonLink to="/sign-in" search={{ redirect: here }} variant="primary">
          <FormattedMessage
            id="order.signIn"
            defaultMessage="Se connecter pour commander"
            description="lien d'un visiteur vers la connexion, sur la page d'un jour de plats à emporter"
          />
        </ButtonLink>
      </Actions>
      <p className={styles["aside"]}>
        <FormattedMessage
          id="order.signIn.ordered"
          defaultMessage="Déjà commandé ? Connectez-vous pour voir votre commande."
          description="ligne discrète sous « Se connecter pour commander », pour qui arrive d'un e-mail de sa commande"
        />
      </p>
    </div>
  );
}

/** Why nothing can be ordered. */
type OrderUnavailable = Exclude<BookingBlockState, "signIn" | "book" | "booked">;

function UnavailableText({
  state,
  closesAt,
}: {
  state: OrderUnavailable;
  closesAt: number;
}): ReactNode {
  const intl = useIntl();
  switch (state) {
    case "cancelled": {
      return (
        <FormattedMessage
          id="order.unavailable.cancelled"
          defaultMessage="Ce jour est annulé."
          description="jour de plats à emporter annulé par l'équipe"
        />
      );
    }
    case "past": {
      return (
        <FormattedMessage
          id="order.unavailable.past"
          defaultMessage="Ce jour est passé."
          description="jour de plats à emporter d'un jour passé"
        />
      );
    }
    case "full": {
      return (
        <FormattedMessage
          id="order.unavailable.soldOut"
          defaultMessage="Tous les plats de ce jour sont épuisés."
          description="jour de plats à emporter dont aucun plat n'a de portion restante, pour qui n'a pas commandé"
        />
      );
    }
    case "closed": {
      return (
        <>
          {intl.formatMessage(ordersClosedText, { cutoff: formatParisDayTime(closesAt) })}{" "}
          {intl.formatMessage(closedHelp)}
        </>
      );
    }
  }
}
