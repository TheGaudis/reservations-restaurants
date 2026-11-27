import { useSuspenseQuery } from "@tanstack/react-query";
import { notFound, useSearch } from "@tanstack/react-router";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { restaurantsQuery, type Restaurant } from "@/features/restaurants/restaurant-query";
import { meQuery } from "@/features/session/me";
import { stripRange } from "@/features/staff/browse";
import { DayFollowers } from "@/features/staff/DayFollowers";
import { ItemsStaffDay } from "@/features/staff/ItemsStaffDay";
import { filterDays, knownFilters, type DayFilters } from "@/features/staff/next-service";
import {
  isMenuStaffService,
  staffAccountsQuery,
  staffDaysQuery,
  staffServiceQuery,
  type StaffService,
} from "@/features/staff/staff-service-query";
import { StaffDay } from "@/features/staff/StaffDay";
import { StaffDays } from "@/features/staff/StaffDays";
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
const nextFollowedKicker = defineMessage<{ restaurant: string }>({
  id: "staff.next.kicker.followed",
  defaultMessage: "Prochain jour suivi · {restaurant}",
  description:
    "surtitre de l'accueil de l'équipe quand le prochain service est un jour que le compte suit",
});

/** The filters of the list of days, from the URL of the staff area, without a restaurant that does not exist. */
export function useDayFilters(): DayFilters {
  const search = useSearch({ from: "/staff" });
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  return knownFilters(
    search,
    restaurants.map((restaurant) => restaurant.slug),
  );
}

interface StaffDayScreenProps {
  /** Today in Paris: past days fade in the strip. */
  today: IsoDate;
  restaurant: string;
  date: IsoDate;
  /** `next`: the screen of `/staff`, the soonest service; `day`: the page of a day picked in the strip. */
  context: "next" | "day";
}

/**
 * The staff screen of one day, shared by `/staff` and `/staff/:restaurant/:date`: the days around it as a strip, then
 * the service, or a way to create the day when the restaurant does not open it. Rendered for staff only: the parent
 * route guards it.
 */
export function StaffDayScreen({ today, restaurant: slug, date, context }: StaffDayScreenProps) {
  const intl = useIntl();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: service } = useSuspenseQuery(staffServiceQuery(slug, date));
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  if (restaurant === undefined) throw notFound();
  let kicker = restaurant.name;
  if (context === "next") {
    const following = service !== null && service.following;
    kicker = intl.formatMessage(following ? nextFollowedKicker : nextKicker, {
      restaurant: restaurant.name,
    });
  }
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
        <ServiceDay restaurant={restaurant} service={service} today={today} kicker={kicker} />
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

/** The filters and the strip above a day: four weeks around `date`, read on their own. */
function DayStrip({ today, date, current }: DayStripProps) {
  const { view = "list" } = useSearch({ from: "/staff" });
  const filters = useDayFilters();
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const range = stripRange(date);
  const { data: days } = useSuspenseQuery(staffDaysQuery(range.from, range.to));
  return (
    <StaffDays
      days={days}
      restaurants={restaurants}
      filters={filters}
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
  kicker: string;
}

/** The staff page of a service of either mode, with who follows it. */
function ServiceDay({ restaurant, service, today, kicker }: ServiceDayProps) {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: accounts } = useSuspenseQuery(staffAccountsQuery);
  // The parent route renders the staff area for a signed-in staff account only.
  if (me === null) return null;
  const followers = <DayFollowers service={service} me={me.id} accounts={accounts} />;
  const props = { restaurant, today, kicker, followers };
  return isMenuStaffService(service) ? (
    <StaffDay {...props} service={service} />
  ) : (
    <ItemsStaffDay {...props} service={service} />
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
    "Aucun jour n'est encore publié. Les brouillons, invisibles pour les usagers, sont dans le planning.",
  description: "accueil de l'équipe sans service publié à venir, mais avec des brouillons",
});
const noneFiltered = defineMessage({
  id: "staff.next.none.filtered",
  defaultMessage: "Aucun jour publié à venir parmi les jours choisis.",
  description:
    "accueil de l'équipe filtré (« Mes jours » ou un restaurant) sans jour publié à venir parmi les jours qui restent",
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
  const { data: days } = useSuspenseQuery(staffDaysQuery(today));
  const filters = useDayFilters();
  const filtered = filters.days !== undefined || filters.at !== undefined;
  let text = intl.formatMessage(filtered ? noneFiltered : noneText);
  if (filterDays(days, filters).some((day) => day.status === "draft")) {
    text = intl.formatMessage(draftsOnlyText);
  }
  return (
    <>
      <DayStrip today={today} date={today} current={undefined} />
      <Page title={intl.formatMessage(noneTitle)}>
        <p className={styles["empty"]}>{text}</p>
        <div className={styles["actions"]}>
          <ButtonLink to="/staff/open" variant="primary">
            {intl.formatMessage(createDay)}
          </ButtonLink>
        </div>
      </Page>
    </>
  );
}
