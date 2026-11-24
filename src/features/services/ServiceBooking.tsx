import { FormattedMessage } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { bookingState } from "@/features/services/service-state";
import { ServiceActions, ServiceRemark } from "@/features/services/ServiceCard";
import type { Service } from "@/features/services/services-query";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";

interface ServiceBookingProps {
  service: Service;
  /** Paris date and instant fixed by the loader of the route. */
  today: IsoDate;
  now: number;
}

/**
 * Foot of a service card: « Réserver » while the service takes bookings, otherwise why it does not. A past day
 * says nothing. The booking mutation checks all of it again.
 */
export function ServiceBooking({ service, today, now }: ServiceBookingProps) {
  switch (bookingState(service, today, now)) {
    case "open": {
      return (
        <ServiceActions>
          <ButtonLink
            to="/$restaurant/$date/book"
            params={{ restaurant: service.restaurant, date: service.date }}
            variant="primary"
          >
            <FormattedMessage
              id="service.book"
              defaultMessage="Réserver"
              description="lien de la fiche d'un service vers le formulaire de réservation"
            />
          </ButtonLink>
        </ServiceActions>
      );
    }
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
