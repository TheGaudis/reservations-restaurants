import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { FormattedMessage } from "react-intl";

import { parisDate } from "@/domain/paris";
import { backToService } from "@/features/booking/booking-messages";
import { bookingPageState, type BookingPageState } from "@/features/booking/booking-state";
import { BookingDetails } from "@/features/booking/BookingDetails";
import { activeBookingOn, loadMyBookings, type MyBooking } from "@/features/booking/bookings-query";
import { BookingsError } from "@/features/booking/BookingsError";
import { MenuBooking } from "@/features/booking/MenuBooking";
import { useMyBookings } from "@/features/booking/use-my-bookings";
import { accentOf } from "@/features/restaurants/accent";
import { serviceQuery } from "@/features/services/services-query";
import type { Me } from "@/features/session/me";
import { RequireRole } from "@/features/session/RequireRole";
import { PagePending } from "@/features/shell/PagePending";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Alert } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

// Booking page of a service, which also edits and cancels the account's booking on it. The loader fixes « today »
// and « now »: rendering never reads the clock.
export const Route = createFileRoute("/$restaurant/$date/book")({
  loader: async ({ context, params }) => {
    const now = Date.now();
    await Promise.all([
      context.queryClient.ensureQueryData(serviceQuery(params.restaurant, params.date)),
      loadMyBookings(context.queryClient),
    ]);
    return { today: parisDate(now), now };
  },
  component: BookingPage,
});

const restaurantRoute = getRouteApi("/$restaurant");

function BookingPage() {
  return <RequireRole atLeast="user">{(me) => <Booking me={me} />}</RequireRole>;
}

/** Why the page has no form. */
function Reason({ state }: { state: BookingPageState }): ReactNode {
  switch (state) {
    case "noService": {
      return (
        <FormattedMessage
          id="booking.unavailable.noService"
          defaultMessage="Le restaurant n'ouvre pas ce jour-là."
          description="page de réservation d'un jour sans service"
        />
      );
    }
    case "cancelled": {
      return (
        <FormattedMessage
          id="booking.unavailable.cancelled"
          defaultMessage="Ce service est annulé."
          description="page de réservation d'un service annulé par l'équipe"
        />
      );
    }
    case "past": {
      return (
        <FormattedMessage
          id="booking.unavailable.past"
          defaultMessage="Ce service est passé."
          description="page de réservation d'un service d'un jour passé"
        />
      );
    }
    case "closed": {
      return (
        <FormattedMessage
          id="booking.unavailable.closed"
          defaultMessage="Les réservations en ligne sont closes pour ce jour. Pour réserver, modifier ou annuler, adressez-vous à l'équipe du restaurant."
          description="page de réservation d'un service dont l'heure limite est passée"
        />
      );
    }
    case "full": {
      return (
        <FormattedMessage
          id="booking.unavailable.full"
          defaultMessage="Ce service est complet."
          description="page de réservation d'un service sans couvert libre, pour un compte qui n'y a pas réservé"
        />
      );
    }
    case "items": {
      return (
        <FormattedMessage
          id="booking.unavailable.items"
          defaultMessage="La commande en ligne de ce service arrive bientôt."
          description="page de réservation d'un service de plats à emporter, pas encore commandable en ligne"
        />
      );
    }
    case "profileIncomplete": {
      return (
        <FormattedMessage
          id="booking.unavailable.profile"
          defaultMessage="Indiquez d'abord vos nom et prénom dans votre compte : ils figureront sur la réservation."
          description="page de réservation d'un compte dont le profil n'a pas encore de nom"
        />
      );
    }
    default: {
      return null;
    }
  }
}

function BookingTitle() {
  return (
    <FormattedMessage
      id="booking.title"
      defaultMessage="Réserver"
      description="titre de la page de réservation"
    />
  );
}

function Booking({ me }: { me: Me }) {
  const { restaurant } = restaurantRoute.useLoaderData();
  const { date } = Route.useParams();
  const { today, now } = Route.useLoaderData();
  const { data: service } = useSuspenseQuery(serviceQuery(restaurant.slug, date));
  const { bookings, failed, retry } = useMyBookings();
  // The booking whose cancellation is on its way: the page shows it until the navigation leaves.
  const [cancelling, setCancelling] = useState<MyBooking | null>(null);
  // Whether the page books or edits is not known yet.
  if (bookings === undefined && !failed) return <PagePending />;
  const params = { restaurant: restaurant.slug, date };
  const kicker = (
    <FormattedMessage
      id="booking.kicker"
      defaultMessage="{restaurant} · {date}"
      description="ligne au-dessus du titre de la page de réservation : restaurant et jour du service"
      values={{ restaurant: restaurant.name, date: formatLongDate(date) }}
    />
  );
  if (bookings === undefined) {
    return (
      <Page accent={accentOf(restaurant.slug)} kicker={kicker} title={<BookingTitle />}>
        <BookingsError onRetry={retry} />
        <div>
          <ButtonLink to="/$restaurant/$date" params={params}>
            <FormattedMessage {...backToService} />
          </ButtonLink>
        </div>
      </Page>
    );
  }
  const booking =
    cancelling ?? (service === null ? undefined : activeBookingOn(bookings, service.id));
  const state = bookingPageState({
    service,
    booked: booking !== undefined,
    role: me.role,
    named: me.name !== "",
    today,
    now,
  });
  return (
    <Page
      accent={accentOf(restaurant.slug)}
      kicker={kicker}
      title={
        booking === undefined ? (
          <BookingTitle />
        ) : (
          <FormattedMessage
            id="booking.title.edit"
            defaultMessage="Ma réservation"
            description="titre de la page de réservation quand le compte a déjà réservé sur ce service"
          />
        )
      }
    >
      {service !== null &&
      service.detail.mode === "menu" &&
      (state === "new" || state === "edit") ? (
        <MenuBooking
          service={service}
          detail={service.detail}
          booking={booking}
          me={me}
          onCancelling={(sent) => {
            setCancelling(sent ? (booking ?? null) : null);
          }}
        />
      ) : (
        <>
          <Alert
            tone="warning"
            action={
              state === "profileIncomplete" ? (
                <ButtonLink to="/me" variant="primary">
                  <FormattedMessage
                    id="booking.unavailable.profile.action"
                    defaultMessage="Compléter mon profil"
                    description="lien de la page de réservation vers le profil du compte, quand il n'a pas de nom"
                  />
                </ButtonLink>
              ) : undefined
            }
          >
            <Reason state={state} />
          </Alert>
          {booking === undefined ? null : <BookingDetails booking={booking} />}
          <div>
            <ButtonLink to="/$restaurant/$date" params={params}>
              <FormattedMessage {...backToService} />
            </ButtonLink>
          </div>
        </>
      )}
    </Page>
  );
}
