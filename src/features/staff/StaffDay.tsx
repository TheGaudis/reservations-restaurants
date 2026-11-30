import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation } from "@tanstack/react-query";
import { useId, type ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import { BookingStatus } from "@/features/staff/BookingStatus";
import { CancelZone } from "@/features/staff/CancelZone";
import { DraftPanel } from "@/features/staff/DraftPanel";
import { ServiceTotals } from "@/features/staff/ServiceTotals";
import { staffBookingRefusal } from "@/features/staff/staff-booking-errors";
import type { MenuStaffService } from "@/features/staff/staff-service-query";
import { StaffBookingList } from "@/features/staff/StaffBookingList";
import { StaffServiceSummary } from "@/features/staff/StaffServiceSummary";
import { UnpublishButton } from "@/features/staff/UnpublishButton";
import { formatLongDate } from "@/intl/dates";
import { telemetrySession } from "@/telemetry";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { showToast } from "@/ui/feedback/toast";
import { Page } from "@/ui/layout/Page";

import styles from "@/features/staff/StaffDay.module.css";

const bookingCancelled = defineMessage<{ name: string }>({
  id: "staff.bookings.cancel.done",
  defaultMessage: "Réservation de {name} annulée.",
  description: "confirmation après l'annulation d'une réservation par l'équipe",
});

interface SectionProps {
  title: ReactNode;
  /** Actions on the title line, reachable above a long list. */
  tools?: ReactNode;
  children: ReactNode;
}

function Section({ title, tools, children }: SectionProps) {
  const id = useId();
  return (
    <section className={styles["section"]} aria-labelledby={id}>
      <div className={styles["sectionHead"]}>
        <h2 id={id} className={styles["heading"]}>
          {title}
        </h2>
        {tools === undefined ? null : <div className={styles["actions"]}>{tools}</div>}
      </div>
      {children}
    </section>
  );
}

interface StaffDayProps {
  restaurant: Restaurant;
  service: MenuStaffService;
  /** Today in Paris: a past service is not cancelled. */
  today: IsoDate;
  /** When the page was loaded: whether online booking is still open. */
  now: number;
  /** Who opened the day and who follows it (`DayFollowers`), at the end of what the day offers. */
  followers: ReactNode;
}

/**
 * The staff page of a service: totals first, then the bookings, then what the service was opened with. A draft has
 * no booking: its page says what it lacks, and offers to publish or discard it.
 */
export function StaffDay({ restaurant, service, today, now, followers }: StaffDayProps) {
  const open = service.status === "open";
  const draft = service.status === "draft";
  return (
    <Page
      accent={accentOf(restaurant.slug)}
      kicker={restaurant.name}
      title={formatLongDate(service.date)}
    >
      <BookingStatus service={service} today={today} now={now} />
      {service.status === "cancelled" ? (
        <Note tone="warning">
          <FormattedMessage
            id="staff.service.cancelled"
            defaultMessage="Ce service est annulé."
            description="fiche d'un service côté équipe : service annulé"
          />
        </Note>
      ) : null}
      {draft ? (
        <DraftPanel service={service} today={today} />
      ) : (
        <Bookings restaurant={restaurant} service={service} />
      )}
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
          {open || draft ? (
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
          {open && service.bookings.length === 0 && service.date >= today ? (
            <UnpublishButton serviceId={service.id} />
          ) : null}
          {draft ? null : (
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
          )}
        </div>
        {followers}
      </Section>
      {open && service.date >= today ? (
        <CancelZone restaurant={restaurant.slug} date={service.date} mode="menu" />
      ) : null}
    </Page>
  );
}

interface BookingsProps {
  restaurant: Restaurant;
  service: MenuStaffService;
}

/** The totals and the bookings of a published service, with the ways to add, change, cancel and print them. */
function Bookings({ restaurant, service }: BookingsProps) {
  const intl = useIntl();
  const cancel = useMutation({
    mutationFn: useConvexMutation(api.staffBookings.cancel),
    onError: (error) => {
      showToast(staffBookingRefusal(intl, error).message, "error");
    },
  });
  const open = service.status === "open";
  return (
    <>
      <ServiceTotals capacity={service.detail.capacity} totals={service.totals} />
      <Section
        title={
          <FormattedMessage
            id="staff.service.bookings"
            defaultMessage="Réservations"
            description="page d'un service côté équipe : titre de la liste des réservations"
          />
        }
        tools={
          open ? (
            <>
              <ButtonLink
                to="/staff/$restaurant/$date/add"
                params={{ restaurant: restaurant.slug, date: service.date }}
                variant="primary"
                size="small"
              >
                <FormattedMessage
                  id="staff.service.addBooking"
                  defaultMessage="Ajouter une réservation"
                  description="page d'un service côté équipe : lien vers la saisie d'une réservation pour quelqu'un"
                />
              </ButtonLink>
              <ButtonLink
                to="/staff/$restaurant/$date/print"
                params={{ restaurant: restaurant.slug, date: service.date }}
                size="small"
              >
                <FormattedMessage
                  id="staff.service.print"
                  defaultMessage="Imprimer"
                  description="page d'un service côté équipe : lien vers les feuilles à imprimer pour la salle et la cuisine"
                />
              </ButtonLink>
            </>
          ) : undefined
        }
      >
        <StaffBookingList
          bookings={service.bookings}
          actions={
            open
              ? {
                  restaurant: restaurant.slug,
                  date: service.date,
                  cancelling: cancel.isPending ? cancel.variables.bookingId : null,
                  onCancel: (booking, name) => {
                    cancel.mutate(
                      { bookingId: booking.id, session: telemetrySession() },
                      {
                        onSuccess: () => {
                          showToast(intl.formatMessage(bookingCancelled, { name }));
                        },
                      },
                    );
                  },
                }
              : null
          }
        />
      </Section>
    </>
  );
}
