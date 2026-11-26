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
import { ChangeLine } from "@/features/booking/ChangeLine";
import { orderRefusal } from "@/features/booking/order-errors";
import { OrderDetails } from "@/features/booking/OrderDetails";
import type { ItemsService } from "@/features/services/services-query";
import type { Me } from "@/features/session/me";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { ConfirmButton } from "@/ui/button/ConfirmButton";
import { Note } from "@/ui/feedback/Alert";
import { showToast } from "@/ui/feedback/toast";

import styles from "@/features/booking/MenuBooking.module.css";

const cancelled = defineMessage({
  id: "order.cancel.done",
  defaultMessage: "Commande annulée.",
  description: "confirmation après l'annulation d'une commande à emporter",
});
const cancelDetail = defineMessage({
  id: "order.cancel.confirm",
  defaultMessage: "Confirmer l'annulation de ma commande",
  description: "nom du bouton d'annulation d'une commande une fois armé",
});

interface ItemsOrderProps {
  service: ItemsService;
  /** `null` for a visitor. */
  me: Me | null;
  /** The account's active order on the day. */
  order: MyOrder | undefined;
  /** Paris date and instant fixed by the loader of the route. */
  today: IsoDate;
  now: number;
}

/**
 * Ordering on a takeaway day, on its page: sign in, « Commander » to the order page, then the order itself with
 * « Modifier la commande » and cancel; or why none of it is possible.
 */
export function ItemsOrder({ service, me, order, today, now }: ItemsOrderProps) {
  const intl = useIntl();
  const cancel = useMutation({
    mutationFn: useConvexMutation(api.bookings.cancel),
    onSuccess: () => {
      showToast(intl.formatMessage(cancelled));
    },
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
          <div className={styles["actions"]}>
            <ButtonLink to="/$restaurant/$date/book" params={params} variant="primary">
              <FormattedMessage
                id="order.action"
                defaultMessage="Commander"
                description="lien vers la page de commande d'un jour de plats à emporter"
              />
            </ButtonLink>
          </div>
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
              <>
                <ChangeLine
                  changeable={changeable}
                  beforeCutoff={now < service.closesAt}
                  closesAt={service.closesAt}
                />
                {changeable ? null : (
                  <>
                    {" "}
                    <FormattedMessage
                      id="order.change.help"
                      defaultMessage="· Pour la modifier, adressez-vous à l'équipe du restaurant."
                      description="après « Ne peut plus être modifiée en ligne », sous une commande"
                    />
                  </>
                )}
              </>
            }
          />
          {changeable ? (
            <div className={styles["actions"]}>
              <ButtonLink to="/$restaurant/$date/book" params={params}>
                <FormattedMessage
                  id="order.edit"
                  defaultMessage="Modifier la commande"
                  description="lien de la page d'un jour vers la page de commande, pour changer sa commande"
                />
              </ButtonLink>
              <ConfirmButton
                detail={intl.formatMessage(cancelDetail)}
                busy={cancel.isPending}
                onConfirm={() => {
                  cancel.mutate({ serviceId: service.id });
                }}
              >
                <FormattedMessage
                  id="order.cancel.action"
                  defaultMessage="Annuler ma commande"
                  description="bouton d'annulation de sa commande, sur la page du jour"
                />
              </ConfirmButton>
            </div>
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
            <UnavailableText state={state} />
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
      <div className={styles["actions"]}>
        <ButtonLink to="/sign-in" search={{ redirect: here }} variant="primary">
          <FormattedMessage
            id="order.signIn"
            defaultMessage="Se connecter pour commander"
            description="lien d'un visiteur vers la connexion, sur la page d'un jour de plats à emporter"
          />
        </ButtonLink>
      </div>
    </div>
  );
}

/** Why nothing can be ordered. */
export type OrderUnavailable = Exclude<BookingBlockState, "signIn" | "book" | "booked">;

/** The sentence of a day that takes no order, here and on the order page. */
export function UnavailableText({ state }: { state: OrderUnavailable }): ReactNode {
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
        <FormattedMessage
          id="order.unavailable.closed"
          defaultMessage="Les commandes en ligne sont closes pour ce jour. Pour commander, adressez-vous à l'équipe du restaurant."
          description="jour de plats à emporter dont l'heure limite de commande est passée"
        />
      );
    }
  }
}
