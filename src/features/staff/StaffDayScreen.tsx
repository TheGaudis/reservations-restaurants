import { useSuspenseQuery } from "@tanstack/react-query";
import { notFound, useSearch } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery, type Restaurant } from "@/features/restaurants/restaurant-query";
import { meQuery } from "@/features/session/me";
import { stripDates, stripRange } from "@/features/staff/browse";
import { DayFollowers } from "@/features/staff/DayFollowers";
import { ItemsStaffDay } from "@/features/staff/ItemsStaffDay";
import { ServiceStrip } from "@/features/staff/ServiceStrip";
import {
  isMenuStaffService,
  staffAccountsQuery,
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

interface StaffDayScreenProps {
  /** Today in Paris: past days fade in the strip. */
  today: IsoDate;
  /** When the page was loaded: whether online booking is still open. */
  now: number;
  restaurant: string;
  date: IsoDate;
}

/**
 * The staff page of one day: the days around it as a strip, then the service, or a way to create the day when the
 * restaurant does not open it. Rendered for staff only: the parent route guards it.
 */
export function StaffDayScreen({ today, now, restaurant: slug, date }: StaffDayScreenProps) {
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: service } = useSuspenseQuery(staffServiceQuery(slug, date));
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  if (restaurant === undefined) throw notFound();
  return (
    <>
      <DayStrip today={today} date={date} current={service === null ? undefined : service.id} />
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
        <ServiceDay restaurant={restaurant} service={service} today={today} now={now} />
      )}
    </>
  );
}

interface DayStripProps {
  today: IsoDate;
  /** The date the page shows. */
  date: IsoDate;
  current: StaffService["id"] | undefined;
}

/** The strip above a day: every day of both restaurants in the four weeks around `date`, read on their own. */
function DayStrip({ today, date, current }: DayStripProps) {
  const { view = "list" } = useSearch({ from: "/staff" });
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const range = stripRange(date);
  const { data: days } = useSuspenseQuery(staffDaysQuery(range.from, range.to));
  return (
    <ServiceStrip
      dates={stripDates(
        days,
        restaurants.map((candidate) => candidate.slug),
      )}
      restaurants={restaurants}
      date={date}
      current={current}
      today={today}
      view={view}
    />
  );
}

interface ServiceDayProps {
  restaurant: Restaurant;
  service: StaffService;
  today: IsoDate;
  now: number;
}

/** The staff page of a service of either mode, with who follows it. */
function ServiceDay({ restaurant, service, today, now }: ServiceDayProps) {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: accounts } = useSuspenseQuery(staffAccountsQuery);
  // The parent route renders the staff area for a signed-in staff account only.
  if (me === null) return null;
  const followers = <DayFollowers service={service} me={me.id} accounts={accounts} />;
  const props = { restaurant, today, now, followers };
  return isMenuStaffService(service) ? (
    <StaffDay {...props} service={service} />
  ) : (
    <ItemsStaffDay {...props} service={service} />
  );
}
