import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import type { MyBooking } from "@/features/booking/bookings-query";
import {
  bookingState,
  canChangeBooking,
  type BookingState,
} from "@/features/services/service-state";
import { ServiceActions, ServiceRemark, ServiceTextBlock } from "@/features/services/ServiceCard";
import type { Service } from "@/features/services/services-query";
import type { Role } from "@/features/session/me";
import { seatsAndTotalText } from "@/intl/amounts";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";

interface ServiceBookingProps {
  service: Service;
  /** Paris date and instant fixed by the loader of the route. */
  today: IsoDate;
  now: number;
  /** Role of the signed-in account; `null` for a visitor. */
  role: Role | null;
  /** The active booking of the signed-in account on this service, if any. */
  booking: MyBooking | undefined;
}

/** What the account booked, in one line: « 3 couverts — 16,00 € ». */
function OwnBooking({ booking }: { booking: MyBooking }) {
  return (
    <ServiceTextBlock
      label={
        <FormattedMessage
          id="service.ownBooking.label"
          defaultMessage="Votre réservation"
          description="surtitre du bloc de la fiche d'un service qui rappelle la réservation du compte connecté"
        />
      }
      text={
        booking.detail.mode === "menu" ? seatsAndTotalText(booking.detail.seats, booking.total) : ""
      }
    />
  );
}

/** Why the service takes no booking, or no change to the account's booking. A past day says nothing. */
function Unavailable({ service, state }: { service: Service; state: BookingState }): ReactNode {
  switch (state) {
    case "cancelled": {
      return (
        <ServiceActions>
          <Note tone="warning">
            <FormattedMessage
              id="service.cancelled"
              defaultMessage="Ce service est annulé."
              description="note de la fiche d'un service annulé par l'équipe"
            />
          </Note>
        </ServiceActions>
      );
    }
    case "closed": {
      return (
        <ServiceActions>
          <Note tone="warning">
            <FormattedMessage
              id="service.closed"
              defaultMessage="Les réservations en ligne sont closes pour ce jour."
              description="note de la fiche d'un service dont l'heure limite de réservation est passée"
            />
          </Note>
        </ServiceActions>
      );
    }
    case "full": {
      return (
        <ServiceRemark>
          {service.detail.mode === "menu" ? (
            <FormattedMessage
              id="service.full.menu"
              defaultMessage="Complet."
              description="phrase de la fiche d'un service à menu complet, à la place de « Réserver »"
            />
          ) : (
            <FormattedMessage
              id="service.full.items"
              defaultMessage="Tous les plats sont épuisés."
              description="phrase de la fiche d'un service dont tous les plats sont épuisés, à la place de « Réserver »"
            />
          )}
        </ServiceRemark>
      );
    }
    default: {
      return null;
    }
  }
}

/**
 * Foot of a service card: « Réserver » while the service takes bookings, otherwise why it does not. An account
 * that already booked sees its booking, and « Modifier ma réservation » while it can still change. The booking
 * mutations check all of it again. A takeaway service has no link: its booking page cannot order yet.
 */
export function ServiceBooking({ service, today, now, role, booking }: ServiceBookingProps) {
  const params = { restaurant: service.restaurant, date: service.date };
  const state = bookingState(service, today, now, role);
  if (booking !== undefined && role !== null) {
    return (
      <>
        <OwnBooking booking={booking} />
        {service.detail.mode === "menu" && canChangeBooking(service, role, today, now) ? (
          <ServiceActions>
            <ButtonLink to="/$restaurant/$date/book" params={params} variant="primary">
              <FormattedMessage
                id="service.editBooking"
                defaultMessage="Modifier ma réservation"
                description="lien de la fiche d'un service vers la page de réservation, quand le compte a déjà réservé"
              />
            </ButtonLink>
          </ServiceActions>
        ) : (
          <Unavailable service={service} state={state} />
        )}
      </>
    );
  }
  if (state !== "open") return <Unavailable service={service} state={state} />;
  if (service.detail.mode === "items") {
    return (
      <ServiceRemark>
        <FormattedMessage
          id="service.items.soon"
          defaultMessage="La commande en ligne arrive bientôt."
          description="phrase de la fiche d'un service de plats à emporter, pas encore commandable en ligne, à la place de « Réserver »"
        />
      </ServiceRemark>
    );
  }
  return (
    <ServiceActions>
      <ButtonLink to="/$restaurant/$date/book" params={params} variant="primary">
        <FormattedMessage
          id="service.book"
          defaultMessage="Réserver"
          description="lien de la fiche d'un service vers le formulaire de réservation"
        />
      </ButtonLink>
    </ServiceActions>
  );
}
