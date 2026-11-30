import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useId, type ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { bookingBlockState } from "@/features/booking/booking-state";
import { isOrder } from "@/features/booking/bookings-query";
import { BookingsError } from "@/features/booking/BookingsError";
import type { DayFrame } from "@/features/booking/day-frame";
import { DayOrderForm } from "@/features/booking/DayOrderForm";
import { ItemsOrder } from "@/features/booking/ItemsOrder";
import { orderRefusal } from "@/features/booking/order-errors";
import type { OrderInput } from "@/features/booking/order-form";
import { ProfileStep } from "@/features/booking/ProfileStep";
import {
  factsOf,
  lastActOf,
  standingOf,
  ticketOf,
  ticketOpen,
} from "@/features/booking/service-view";
import { ServiceTicket } from "@/features/booking/ServiceTicket";
import { useMyBookings } from "@/features/booking/use-my-bookings";
import { ItemsDetails } from "@/features/services/ItemsDetails";
import { bookingState } from "@/features/services/service-state";
import type { ItemsService } from "@/features/services/services-query";
import type { Me } from "@/features/session/me";
import { LiveCountsNote } from "@/features/shell/live-counts";
import { telemetrySession } from "@/telemetry";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Skeleton } from "@/ui/feedback/Skeleton";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

const route = getRouteApi("/$restaurant/$date");

const ordered = defineMessage({
  id: "order.form.ordered",
  defaultMessage: "Commande enregistrée.",
  description: "confirmation après une commande à emporter",
});
const updated = defineMessage({
  id: "order.form.updated",
  defaultMessage: "Commande modifiée.",
  description: "confirmation après la modification d'une commande à emporter",
});
const changeText = defineMessage({
  id: "order.edit",
  defaultMessage: "Modifier ma commande",
  description:
    "lien du ticket de sa commande qui rend la liste du jour, en dessous, modifiable avec la commande dedans",
});
const orderText = defineMessage({
  id: "order.form.submit",
  defaultMessage: "Commander",
  description: "bouton de la barre de commande, en bas de l'écran, qui envoie la commande",
});
const saveText = defineMessage({
  id: "order.form.save",
  defaultMessage: "Enregistrer",
  description: "bouton de la barre de commande qui enregistre la modification d'une commande",
});

interface ItemsDayProps {
  service: ItemsService;
  /** `null` for a visitor. */
  me: Me | null;
  /** Paris date and instant fixed by the loader of the route. */
  today: IsoDate;
  now: number;
  frame: DayFrame;
}

/**
 * The page of a takeaway day: the account's order as a ticket above the card once it holds one, and the card with
 * the list of the day, which is the order form for an account that can order. « Modifier ma commande » turns the
 * list back into the form with the order in it, at its own address (`change`), so that « back » leaves it; the
 * ticket is then one line of what is saved.
 */
export function ItemsDay({ service, me, today, now, frame }: ItemsDayProps) {
  const intl = useIntl();
  const ticketId = useId();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const { bookings, failed, retry } = useMyBookings();
  // After an act, the page drops the state the URL held: the ticket says what happened.
  const settle = () => navigate({ search: {}, replace: true, resetScroll: false });
  const order = useMutation({
    mutationFn: useConvexMutation(api.orders.order),
    onSuccess: async () => {
      showToast(intl.formatMessage(ordered));
      await settle();
    },
  });
  const update = useMutation({
    mutationFn: useConvexMutation(api.orders.update),
    onSuccess: async () => {
      showToast(intl.formatMessage(updated));
      await settle();
    },
  });
  const cancel = useMutation({
    mutationFn: useConvexMutation(api.bookings.cancel),
    onSuccess: settle,
    onError: (error) => {
      showToast(orderRefusal(intl, error, () => undefined).message, "error");
    },
  });
  const updateProfile = useMutation({ mutationFn: useConvexMutation(api.users.updateProfile) });
  const lastAct = lastActOf([
    { act: "booked", succeeded: order.isSuccess, at: order.submittedAt },
    { act: "updated", succeeded: update.isSuccess, at: update.submittedAt },
    { act: "cancelled", succeeded: cancel.isSuccess, at: cancel.submittedAt },
  ]);
  const role = me === null ? null : me.role;
  const standing = standingOf({ service, bookings: bookings ?? [], role, today, now });
  const facts = factsOf(
    bookingState(service, today, now, role),
    standing.kind,
    now < service.closesAt,
  );
  const ticket =
    bookings === undefined
      ? null
      : ticketOf(standing, bookings, service.id, lastAct === "cancelled");
  const changing = search.change === true && ticket !== null && ticket.kind === "booked";
  const state = bookingBlockState({
    service,
    booked: standing.kind === "booked" || standing.kind === "fixed",
    role,
    today,
    now,
  });
  const params = { restaurant: service.restaurant, date: service.date };

  let lead = null;
  if (ticket !== null) {
    const open =
      !changing &&
      ticketOpen({
        kind: ticket.kind,
        chosen: search.ticket,
        changing: false,
        lastAct,
        pastDay: service.date < today,
      });
    lead = (
      <ServiceTicket
        ticket={ticket}
        open={open}
        onToggle={
          changing
            ? undefined
            : () => {
                void navigate({
                  search: (previous) => ({ ...previous, ticket: open ? "closed" : "open" }),
                  replace: true,
                  resetScroll: false,
                });
              }
        }
        focus={lastAct !== null && !changing}
        id={ticketId}
        beforeCutoff={now < service.closesAt}
        pastDay={service.date < today}
        change={
          <ButtonLink to="/$restaurant/$date" params={params} search={{ change: true }}>
            {intl.formatMessage(changeText)}
          </ButtonLink>
        }
        cancelling={cancel.isPending}
        onCancel={() => {
          cancel.mutate({ serviceId: service.id, session: telemetrySession() });
        }}
      />
    );
  }

  let form: ReactNode = undefined;
  let profile: ReactNode = null;
  if (me !== null && state === "book" && me.name === "") {
    profile = (
      <ProfileStep
        intro={
          <FormattedMessage
            id="order.profile.intro"
            defaultMessage="Avant votre première commande, complétez votre profil."
            description="page d'un jour de plats à emporter : invitation à donner son nom avant de commander"
          />
        }
        me={me}
        onSave={(profileInput) => updateProfile.mutateAsync(profileInput)}
      />
    );
  } else if (me !== null && state === "book") {
    form = (
      <DayOrderForm
        key="new"
        items={service.detail.items}
        held={null}
        submitText={orderText}
        onSubmit={(input: OrderInput) =>
          order.mutateAsync({ serviceId: service.id, ...input, session: telemetrySession() })
        }
      />
    );
  } else if (changing && ticket !== null && isOrder(ticket.booking)) {
    const held = ticket.booking;
    form = (
      <DayOrderForm
        key={held.id}
        items={service.detail.items}
        held={{ lines: held.detail.lines, observation: held.observation }}
        submitText={saveText}
        onSubmit={(input: OrderInput) =>
          update.mutateAsync({ serviceId: service.id, ...input, session: telemetrySession() })
        }
        dismiss={
          <ButtonLink
            to="/$restaurant/$date"
            params={params}
            search={{ ticket: "open" }}
            replace
            resetScroll={false}
            variant="ghost"
            onClick={() => {
              // The change closes: the ticket takes the focus back.
              document.getElementById(ticketId)?.focus({ preventScroll: true });
            }}
          >
            <FormattedMessage
              id="order.form.keep"
              defaultMessage="Garder ma commande"
              description="lien sous la liste du jour en cours de modification, qui la quitte sans rien enregistrer ; pas « Annuler », qui nommerait l'annulation de la commande"
            />
          </ButtonLink>
        }
      />
    );
  }

  return (
    <Page {...frame} lead={lead}>
      {facts.seats || form !== undefined ? <LiveCountsNote /> : null}
      <ItemsDetails service={service} facts={facts} form={form} />
      {bookings === undefined ? (
        failed ? (
          <BookingsError onRetry={retry} />
        ) : (
          <Skeleton shape="card" />
        )
      ) : (
        (profile ?? <ItemsOrder service={service} state={state} />)
      )}
    </Page>
  );
}
