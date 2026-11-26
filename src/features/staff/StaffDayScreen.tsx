import { useSuspenseQuery } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery, type Restaurant } from "@/features/restaurants/restaurant-query";
import { ItemsStaffDay } from "@/features/staff/ItemsStaffDay";
import { ServiceStrip } from "@/features/staff/ServiceStrip";
import {
  isMenuStaffService,
  staffDaysQuery,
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
  /** Today in Paris: the strip lists the days from it on, drafts included. */
  today: IsoDate;
  restaurant: string;
  date: IsoDate;
  /** `next`: the screen of `/staff`, the soonest service; `day`: the page of a day picked in the strip. */
  context: "next" | "day";
}

/**
 * The staff screen of one day, shared by `/staff` and `/staff/:restaurant/:date`: the coming days as a strip, then
 * the service, or a way to create the day when the restaurant does not open it. Rendered for staff only: the parent
 * route guards it.
 */
export function StaffDayScreen({ today, restaurant: slug, date, context }: StaffDayScreenProps) {
  const intl = useIntl();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: days } = useSuspenseQuery(staffDaysQuery(today));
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
        services={days}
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
                  id="staff.service.create"
                  defaultMessage="Créer ce jour"
                  description="page d'un jour côté équipe sans service : lien vers la création d'un brouillon pour ce jour"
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

const noneTitle = defineMessage({
  id: "staff.next.none.title",
  defaultMessage: "Aucun service à venir",
  description:
    "titre de l'accueil de l'équipe quand aucun jour n'est publié à partir d'aujourd'hui",
});
const noneText = defineMessage({
  id: "staff.next.none.text",
  defaultMessage: "Aucun des deux restaurants n'a de jour ouvert à partir d'aujourd'hui.",
  description: "accueil de l'équipe sans service à venir ni brouillon",
});
const draftsOnlyText = defineMessage({
  id: "staff.next.none.drafts",
  defaultMessage:
    "Aucun jour n'est encore publié. Les brouillons, invisibles pour les usagers, sont dans la bande ci-dessus.",
  description: "accueil de l'équipe sans service publié à venir, mais avec des brouillons",
});
const createDay = defineMessage({
  id: "staff.next.none.create",
  defaultMessage: "Nouveau jour",
  description: "accueil de l'équipe sans service à venir : lien vers la création d'un jour",
});

interface NoUpcomingServiceProps {
  /** Today in Paris. */
  today: IsoDate;
}

/**
 * `/staff` when no published service is coming: the strip still shows the drafts and the cancelled days, then the
 * way to create a day, said again in words.
 */
export function NoUpcomingService({ today }: NoUpcomingServiceProps) {
  const intl = useIntl();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: days } = useSuspenseQuery(staffDaysQuery(today));
  const drafts = days.some((day) => day.status === "draft");
  return (
    <>
      <ServiceStrip services={days} restaurants={restaurants} />
      <Page title={intl.formatMessage(noneTitle)}>
        <p className={styles["empty"]}>{intl.formatMessage(drafts ? draftsOnlyText : noneText)}</p>
        <div className={styles["actions"]}>
          <ButtonLink to="/staff/open" variant="primary">
            {intl.formatMessage(createDay)}
          </ButtonLink>
        </div>
      </Page>
    </>
  );
}
