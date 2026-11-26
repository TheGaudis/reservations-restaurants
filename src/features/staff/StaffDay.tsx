import { useId, type ReactNode } from "react";
import { FormattedMessage } from "react-intl";

import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import { ServiceTotals } from "@/features/staff/ServiceTotals";
import type { StaffService } from "@/features/staff/staff-service-query";
import { StaffBookingList } from "@/features/staff/StaffBookingList";
import { StaffServiceSummary } from "@/features/staff/StaffServiceSummary";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

import styles from "@/features/staff/StaffDay.module.css";

interface SectionProps {
  title: ReactNode;
  children: ReactNode;
}

function Section({ title, children }: SectionProps) {
  const id = useId();
  return (
    <section className={styles["section"]} aria-labelledby={id}>
      <h2 id={id} className={styles["heading"]}>
        {title}
      </h2>
      {children}
    </section>
  );
}

interface StaffDayProps {
  restaurant: Restaurant;
  service: StaffService;
  /** The line above the date: the restaurant, and on `/staff` that this is the next service. */
  kicker: ReactNode;
}

/** The staff page of a service: totals first, then the bookings, then what the service was opened with. */
export function StaffDay({ restaurant, service, kicker }: StaffDayProps) {
  return (
    <Page accent={accentOf(restaurant.slug)} kicker={kicker} title={formatLongDate(service.date)}>
      {service.status === "cancelled" ? (
        <Note tone="warning">
          <FormattedMessage
            id="staff.service.cancelled"
            defaultMessage="Ce service est annulé."
            description="fiche d'un service côté équipe : service annulé"
          />
        </Note>
      ) : null}
      <ServiceTotals capacity={service.detail.capacity} totals={service.totals} />
      <Section
        title={
          <FormattedMessage
            id="staff.service.bookings"
            defaultMessage="Réservations"
            description="page d'un service côté équipe : titre de la liste des réservations"
          />
        }
      >
        <StaffBookingList bookings={service.bookings} />
      </Section>
      <Section
        title={
          <FormattedMessage
            id="staff.service.details"
            defaultMessage="Le service"
            description="page d'un service côté équipe : titre de ce que le service propose (menu, fin des réservations, tarifs)"
          />
        }
      >
        <StaffServiceSummary service={service} />
        <div className={styles["actions"]}>
          {service.status === "open" ? (
            <ButtonLink
              to="/staff/$restaurant/$date/edit"
              params={{ restaurant: restaurant.slug, date: service.date }}
              variant="primary"
            >
              <FormattedMessage
                id="staff.service.edit"
                defaultMessage="Modifier le service"
                description="page d'un service côté équipe : lien vers la modification du menu, des couverts, des prix et de la fin des réservations"
              />
            </ButtonLink>
          ) : null}
          <ButtonLink
            to="/$restaurant/$date"
            params={{ restaurant: restaurant.slug, date: service.date }}
          >
            <FormattedMessage
              id="staff.service.public"
              defaultMessage="Voir la page publique"
              description="page d'un jour côté équipe : lien vers la page du jour que voient les usagers"
            />
          </ButtonLink>
        </div>
      </Section>
    </Page>
  );
}
