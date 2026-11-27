import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import {
  bookingBlockState,
  isChangeable,
  type BookingBlockState,
} from "@/features/booking/booking-state";
import type { MyOrder } from "@/features/booking/bookings-query";
import { CancelBooking } from "@/features/booking/CancelBooking";
import { ChangeLine } from "@/features/booking/ChangeLine";
import { orderRefusal } from "@/features/booking/order-errors";
import { OrderDetails } from "@/features/booking/OrderDetails";
import { ordersClosedText } from "@/features/services/service-messages";
import type { ItemsService } from "@/features/services/services-query";
import type { Me } from "@/features/session/me";
import { formatParisDayTime } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { showToast } from "@/ui/feedback/toast";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/booking/MenuBooking.module.css";

const cancelledText = defineMessage({
  id: "order.cancel.done",
  defaultMessage:
    "Votre commande est annulée. Vous pouvez commander de nouveau tant que les commandes sont ouvertes.",
  description:
    "au-dessus de « Commander », sur la page du jour, juste après que le compte a annulé sa commande",
});
const cancelledWithText = defineMessage({
  id: "order.cancelledWithService",
  defaultMessage: "Votre commande est annulée avec lui : vous n'avez rien à régler.",
  description: "après « Ce jour est annulé. », quand le compte y avait commandé",
});
const closedHelp = defineMessage({
  id: "order.unavailable.closed",
  defaultMessage: "Pour commander encore, adressez-vous à l'équipe du restaurant.",
  description:
    "après « Les commandes en ligne sont closes depuis le … », pour qui n'a pas commandé",
});
const fixedHelp = defineMessage({
  id: "order.change.help",
  defaultMessage:
    "Un empêchement ? Prévenez l'équipe du restaurant : elle peut encore modifier votre commande.",
  description:
    "sous sa commande, après « Les commandes en ligne sont closes depuis le … » : elle ne change plus en ligne",
});

interface ItemsOrderProps {
  service: ItemsService;
  /** `null` for a visitor. */
  me: Me | null;
  /** The account's active order on the day. */
  order: MyOrder | undefined;
  /** The account held an order on the day when the staff cancelled it. */
  cancelledWith: boolean;
  /** Paris date and instant fixed by the loader of the route. */
  today: IsoDate;
  now: number;
}

/**
 * Ordering on a takeaway day, on its page: sign in, « Commander » to the order page, then the order itself with
 * « Modifier ma commande » and cancel; or why none of it is possible. A cancellation is said above « Commander » for
 * as long as the page stays open.
 */
export function ItemsOrder({ service, me, order, cancelledWith, today, now }: ItemsOrderProps) {
  const intl = useIntl();
  const cancel = useMutation({
    mutationFn: useConvexMutation(api.bookings.cancel),
    onError: (error) => {
      showToast(orderRefusal(intl, error, () => undefined).message, "error");
    },
  });
  const state = bookingBlockState({
    service,
    booked: order !== undefined,
    role: me === null ? null : me.role,
    today,
    now,
  });
  const params = { restaurant: service.restaurant, date: service.date };
  switch (state) {
    case "signIn": {
      return <SignInToOrder />;
    }
    case "book": {
      return (
        <div className={styles["block"]}>
          {cancel.isSuccess ? (
            <output className={styles["intro"]}>{intl.formatMessage(cancelledText)}</output>
          ) : null}
          <Actions>
            <ButtonLink to="/$restaurant/$date/book" params={params} variant="primary">
              <FormattedMessage
                id="order.action"
                defaultMessage="Commander"
                description="lien vers la page de commande d'un jour de plats à emporter"
              />
            </ButtonLink>
          </Actions>
        </div>
      );
    }
    case "booked": {
      if (me === null || order === undefined) return null;
      const changeable = isChangeable(order, me.role, today, now);
      return (
        <div className={styles["block"]}>
          <OrderDetails
            order={order}
            foot={
              changeable ? (
                <ChangeLine
                  changeable
                  beforeCutoff={now < service.closesAt}
                  closesAt={service.closesAt}
                />
              ) : undefined
            }
          />
          {changeable ? null : (
            <p className={styles["intro"]}>
              <FixedOrderText closesAt={service.closesAt} />
            </p>
          )}
          {changeable ? (
            <Actions>
              <ButtonLink to="/$restaurant/$date/book" params={params}>
                <FormattedMessage
                  id="order.edit"
                  defaultMessage="Modifier ma commande"
                  description="lien de la page d'un jour vers la page de commande, pour changer sa commande"
                />
              </ButtonLink>
            </Actions>
          ) : null}
          {changeable ? (
            <CancelBooking
              what="order"
              busy={cancel.isPending}
              onConfirm={() => {
                cancel.mutate({ serviceId: service.id });
              }}
            />
          ) : null}
        </div>
      );
    }
    default: {
      // A day without items yet says so above, with its items.
      if (state === "full" && service.detail.items.length === 0) return null;
      return (
        <div className={styles["block"]}>
          <Note tone="warning">
            <UnavailableText state={state} closesAt={service.closesAt} />
          </Note>
          {state === "cancelled" && cancelledWith ? (
            <p className={styles["intro"]}>{intl.formatMessage(cancelledWithText)}</p>
          ) : null}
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
export type OrderUnavailable = Exclude<BookingBlockState, "signIn" | "book" | "booked">;

/** The sentence of a day that takes no order, here and on the order page. */
/** That an order no longer changes online, and whom to tell. */
export function FixedOrderText({ closesAt }: { closesAt: number }) {
  const intl = useIntl();
  return (
    <>
      {intl.formatMessage(ordersClosedText, { cutoff: formatParisDayTime(closesAt) })}{" "}
      {intl.formatMessage(fixedHelp)}
    </>
  );
}

interface UnavailableTextProps {
  state: OrderUnavailable;
  closesAt: number;
}

export function UnavailableText({ state, closesAt }: UnavailableTextProps): ReactNode {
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
