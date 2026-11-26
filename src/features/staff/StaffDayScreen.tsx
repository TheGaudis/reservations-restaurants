import { useSuspenseQuery } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery, type Restaurant } from "@/features/restaurants/restaurant-query";
import { servicesFromQuery } from "@/features/services/services-query";
import { ItemsStaffDay } from "@/features/staff/ItemsStaffDay";
import { ServiceStrip } from "@/features/staff/ServiceStrip";
import {
  isMenuStaffService,
  staffServiceQuery,
  type StaffService,
} from "@/features/staff/staff-service-query";
import { StaffDay } from "@/features/staff/StaffDay";
import { formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

import styles from "@/features/staff/StaffDay.module.css";

const nextKicker = defineMessage<{ restaurant: string }>({
  id: "staff.next.kicker",
  defaultMessage: "Prochain service · {restaurant}",
  description: "surtitre de l'accueil de l'équipe, au-dessus de la date du prochain service",
});

interface StaffDayScreenProps {
  /** Today in Paris: the strip lists the days from it on. */
  today: IsoDate;
  restaurant: string;
  date: IsoDate;
  /** `next`: the screen of `/staff`, the soonest service; `day`: the page of a day picked in the strip. */
  context: "next" | "day";
}

/**
 * The staff screen of one day, shared by `/staff` and `/staff/:restaurant/:date`: the coming days as a strip, then
 * the service, or a way to open the day when the restaurant does not open it. Rendered for staff only: the parent
 * route guards it.
 */
export function StaffDayScreen({ today, restaurant: slug, date, context }: StaffDayScreenProps) {
  const intl = useIntl();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: services } = useSuspenseQuery(servicesFromQuery(today));
  const { data: service } = useSuspenseQuery(staffServiceQuery(slug, date));
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  if (restaurant === undefined) throw notFound();
  const kicker =
    context === "next"
      ? intl.formatMessage(nextKicker, { restaurant: restaurant.name })
      : restaurant.name;
  return (
    <>
      <ServiceStrip
        services={services}
        restaurants={restaurants}
        current={service === null ? undefined : service.id}
      />
      {service === null ? (
        <Page accent={accentOf(slug)} kicker={restaurant.name} title={formatLongDate(date)}>
          <Note tone="warning">
            <FormattedMessage
              id="staff.service.none"
              defaultMessage="Ce restaurant n'est pas ouvert ce jour-là."
              description="page d'un jour côté équipe : aucun service à cette date"
            />
          </Note>
          {date < today ? null : (
            <div className={styles["actions"]}>
              <ButtonLink to="/staff/open" search={{ restaurant: slug, date }} variant="primary">
                <FormattedMessage
                  id="staff.service.open"
                  defaultMessage="Ouvrir ce jour"
                  description="page d'un jour côté équipe : lien vers l'ouverture de ce jour"
                />
              </ButtonLink>
            </div>
          )}
        </Page>
      ) : (
        <ServiceDay restaurant={restaurant} service={service} today={today} kicker={kicker} />
      )}
    </>
  );
}

interface ServiceDayProps {
  restaurant: Restaurant;
  service: StaffService;
  today: IsoDate;
  kicker: string;
}

/** The staff page of a service of either mode. */
function ServiceDay({ restaurant, service, today, kicker }: ServiceDayProps) {
  return isMenuStaffService(service) ? (
    <StaffDay restaurant={restaurant} service={service} today={today} kicker={kicker} />
  ) : (
    <ItemsStaffDay restaurant={restaurant} service={service} today={today} kicker={kicker} />
  );
}

/** `/staff` when no service is coming: the strip's way to open a day, said again in words. */
export function NoUpcomingService() {
  return (
    <Page
      title={
        <FormattedMessage
          id="staff.next.none.title"
          defaultMessage="Aucun service à venir"
          description="titre de l'accueil de l'équipe quand aucun jour n'est ouvert à partir d'aujourd'hui"
        />
      }
    >
      <p className={styles["empty"]}>
        <FormattedMessage
          id="staff.next.none.text"
          defaultMessage="Aucun des deux restaurants n'a de jour ouvert à partir d'aujourd'hui."
          description="accueil de l'équipe sans service à venir"
        />
      </p>
      <div className={styles["actions"]}>
        <ButtonLink to="/staff/open" variant="primary">
          <FormattedMessage
            id="staff.next.none.open"
            defaultMessage="Ouvrir un jour"
            description="accueil de l'équipe sans service à venir : lien vers l'ouverture d'un jour"
          />
        </ButtonLink>
      </div>
    </Page>
  );
}
