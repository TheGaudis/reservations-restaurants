import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useId } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { bookingErrorMessage } from "@/features/booking/booking-errors";
import { bookingBlockState } from "@/features/booking/booking-state";
import { isMenuBooking } from "@/features/booking/bookings-query";
import { BookingsError } from "@/features/booking/BookingsError";
import type { DayFrame } from "@/features/booking/day-frame";
import { EditForm, MenuBooking } from "@/features/booking/MenuBooking";
import {
  factsOf,
  lastActOf,
  standingOf,
  ticketOf,
  ticketOpen,
} from "@/features/booking/service-view";
import { ServiceTicket } from "@/features/booking/ServiceTicket";
import { useMyBookings } from "@/features/booking/use-my-bookings";
import { bookingState } from "@/features/services/service-state";
import { ServiceDetails } from "@/features/services/ServiceDetails";
import type { MenuService } from "@/features/services/services-query";
import type { Me } from "@/features/session/me";
import { LiveCountsNote } from "@/features/shell/live-counts";
import { telemetrySession } from "@/telemetry";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Skeleton } from "@/ui/feedback/Skeleton";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

const route = getRouteApi("/$restaurant/$date");

const booked = defineMessage({
  id: "booking.form.booked",
  defaultMessage: "Réservation enregistrée.",
  description: "confirmation après une réservation",
});
const updated = defineMessage({
  id: "booking.form.updated",
  defaultMessage: "Réservation modifiée.",
  description: "confirmation après la modification d'une réservation",
});
const changeText = defineMessage({
  id: "booking.edit",
  defaultMessage: "Modifier ma réservation",
  description:
    "lien du ticket de sa réservation qui ouvre sa modification, en place des lignes de la réservation",
});

interface MenuDayProps {
  service: MenuService;
  /** `null` for a visitor. */
  me: Me | null;
  /** Paris date and instant fixed by the loader of the route. */
  today: IsoDate;
  now: number;
  frame: DayFrame;
}

/**
 * The page of a `menu` service: the account's booking as a ticket above the card once it holds one, the card that
 * everyone reads, and under it the way to book. The ticket folds to one line; it unfolds on its own where it is what
 * the page has to say (`ticketOpen`), and the account's own choice is kept in the URL (`ticket`). Changing the
 * booking happens in the ticket, at its own address (`change`), so that « back » closes it.
 */
export function MenuDay({ service, me, today, now, frame }: MenuDayProps) {
  const intl = useIntl();
  const ticketId = useId();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const { bookings, failed, retry } = useMyBookings();
  // After an act, the page drops the state the URL held: the ticket says what happened.
  const settle = () => navigate({ search: {}, replace: true, resetScroll: false });
  const book = useMutation({
    mutationFn: useConvexMutation(api.bookings.book),
    onSuccess: async () => {
      showToast(intl.formatMessage(booked));
      await settle();
    },
  });
  const update = useMutation({
    mutationFn: useConvexMutation(api.bookings.update),
    onSuccess: async () => {
      showToast(intl.formatMessage(updated));
      await settle();
    },
  });
  const cancel = useMutation({
    mutationFn: useConvexMutation(api.bookings.cancel),
    onSuccess: settle,
    onError: (error) => {
      showToast(bookingErrorMessage(intl, error), "error");
    },
  });
  const lastAct = lastActOf([
    { act: "booked", succeeded: book.isSuccess, at: book.submittedAt },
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
  const params = { restaurant: service.restaurant, date: service.date };
  let lead = null;
  if (ticket !== null) {
    const open = ticketOpen({
      kind: ticket.kind,
      chosen: search.ticket,
      changing,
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
        body={
          changing && isMenuBooking(ticket.booking) ? (
            <EditForm
              service={service}
              booking={ticket.booking}
              onSave={(input) => update.mutateAsync({ ...input, session: telemetrySession() })}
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
                    id="booking.form.keep"
                    defaultMessage="Ne rien changer"
                    description="lien qui ferme la modification de sa réservation sans rien enregistrer ; pas « Annuler », qui nommerait l'annulation de la réservation"
                  />
                </ButtonLink>
              }
            />
          ) : undefined
        }
        cancelling={cancel.isPending}
        onCancel={() => {
          cancel.mutate({ serviceId: service.id, session: telemetrySession() });
        }}
      />
    );
  }
  return (
    <Page {...frame} lead={lead}>
      {facts.seats ? <LiveCountsNote /> : null}
      <ServiceDetails service={service} tier={me === null ? null : me.tier} facts={facts} />
      {bookings === undefined ? (
        failed ? (
          <BookingsError onRetry={retry} />
        ) : (
          <Skeleton shape="card" />
        )
      ) : (
        <MenuBooking
          service={service}
          me={me}
          state={bookingBlockState({
            service,
            booked: standing.kind === "booked" || standing.kind === "fixed",
            role,
            today,
            now,
          })}
          onBook={(input) => book.mutateAsync({ ...input, session: telemetrySession() })}
        />
      )}
    </Page>
  );
}
