import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import { addDays, mondayOf } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import {
  EARLIER_DAYS,
  emptyWeekCreateDate,
  foldPastDates,
  LATER_DAYS,
  plannedWeeks,
  type DayRange,
  type ListWeek,
} from "@/features/staff/browse";
import type { DayFilters } from "@/features/staff/next-service";
import { PlannedDateRow } from "@/features/staff/PlannedDateRow";
import type { StaffListDay } from "@/features/staff/staff-service-query";
import { formatDayLongMonth, formatLongDate } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";

import styles from "@/features/staff/PlanningList.module.css";

const weekTitle = defineMessage<{ monday: string }>({
  id: "staff.planning.week",
  defaultMessage: "Semaine du {monday}",
  description: "titre d'une semaine du planning de l'équipe (« Semaine du 30 novembre »)",
});
const thisWeekText = defineMessage({
  id: "staff.planning.thisWeek",
  defaultMessage: "Cette semaine",
  description: "repère de la semaine en cours dans le planning de l'équipe",
});
const noneFollowed = defineMessage({
  id: "staff.planning.week.noneMine",
  defaultMessage: "Aucun jour suivi cette semaine.",
  description: "semaine du planning de l'équipe filtré sur « Mes jours », sans jour suivi",
});
const foldedText = defineMessage<{ count: number }>({
  id: "staff.planning.folded",
  defaultMessage:
    "{count, plural, one {# jour passé cette semaine} other {# jours passés cette semaine}}",
  description:
    "lien discret en haut de la semaine en cours du planning de l'équipe, qui montre les jours déjà passés de la semaine",
});
const emptyWeekText = defineMessage({
  id: "staff.planning.week.empty",
  defaultMessage: "Rien de prévu cette semaine",
  description: "seule ligne d'une semaine du planning de l'équipe où aucun jour n'est prévu",
});
const createText = defineMessage({
  id: "staff.planning.week.create",
  defaultMessage: "Créer",
  description:
    "lien d'une semaine vide du planning de l'équipe vers la création d'un brouillon, le lundi ou aujourd'hui",
});
const createLabel = defineMessage<{ date: string }>({
  id: "staff.planning.week.create.label",
  defaultMessage: "Créer un jour le {date}",
  description:
    "nom accessible du lien « Créer » d'une semaine vide du planning de l'équipe ; {date} : le lundi, ou aujourd'hui",
});
const earlierText = defineMessage({
  id: "staff.planning.earlier",
  defaultMessage: "↑ Semaines précédentes",
  description: "lien du planning de l'équipe qui ajoute deux semaines passées en haut",
});
const laterText = defineMessage({
  id: "staff.planning.later",
  defaultMessage: "↓ Semaines suivantes",
  description: "lien du planning de l'équipe qui ajoute quatre semaines en bas",
});

interface PlanningListProps {
  days: readonly StaffListDay[];
  restaurants: readonly Restaurant[];
  filters: DayFilters;
  today: IsoDate;
  range: DayRange;
  /** The URL says where the list starts: the past dates of this week show, not folded. */
  unfolded: boolean;
}

/**
 * Week after week, opened on today: the past dates of this week folded into one line, a week with nothing planned as
 * one row, each other date with its days or a quiet row that offers to create one; earlier and later weeks on demand.
 */
export function PlanningList({
  days,
  restaurants,
  filters,
  today,
  range,
  unfolded,
}: PlanningListProps) {
  const intl = useIntl();
  const weeks = foldPastDates(
    plannedWeeks(
      days,
      filters,
      range,
      restaurants.map((restaurant) => restaurant.slug),
    ),
    today,
    unfolded,
  );
  return (
    <div className={styles["planning"]}>
      <Link
        to="/staff"
        search={(previous) => ({ ...previous, from: addDays(range.from, -EARLIER_DAYS) })}
        resetScroll={false}
        className={styles["more"]}
      >
        {intl.formatMessage(earlierText)}
      </Link>
      {weeks.map((week) => (
        <Week
          key={week.monday}
          week={week}
          restaurants={restaurants}
          filters={filters}
          today={today}
        />
      ))}
      <Link
        to="/staff"
        search={(previous) => ({ ...previous, to: addDays(range.to, LATER_DAYS) })}
        resetScroll={false}
        className={styles["more"]}
      >
        {intl.formatMessage(laterText)}
      </Link>
    </div>
  );
}

interface WeekProps {
  week: ListWeek<StaffListDay>;
  restaurants: readonly Restaurant[];
  filters: DayFilters;
  today: IsoDate;
}

function Week({ week, restaurants, filters, today }: WeekProps) {
  const intl = useIntl();
  const current = week.monday === mondayOf(today);
  const listed = !week.empty && week.dates.length > 0;
  // With « Mes jours », a week without any followed day says so, unless its past dates are folded.
  const noneLeft = !week.empty && week.dates.length === 0 && week.folded === 0;
  return (
    <section className={styles["week"]} data-past={addDays(week.monday, 6) < today || undefined}>
      <h2 className={styles["title"]}>
        <span>{intl.formatMessage(weekTitle, { monday: formatDayLongMonth(week.monday) })}</span>
        {current ? (
          <span className={styles["current"]}>{intl.formatMessage(thisWeekText)}</span>
        ) : null}
      </h2>
      {week.empty ? <EmptyWeek monday={week.monday} today={today} at={filters.at} /> : null}
      {week.folded > 0 ? (
        <Link
          to="/staff"
          search={(previous) => ({ ...previous, from: week.monday })}
          resetScroll={false}
          className={styles["folded"]}
        >
          {intl.formatMessage(foldedText, { count: week.folded })}
        </Link>
      ) : null}
      {noneLeft ? <p className={styles["none"]}>{intl.formatMessage(noneFollowed)}</p> : null}
      {listed ? (
        <ul className={styles["dates"]}>
          {week.dates.map((planned) => (
            <PlannedDateRow
              key={planned.date}
              planned={planned}
              restaurants={restaurants}
              today={today}
              filters={filters}
            />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

interface EmptyWeekProps {
  monday: IsoDate;
  today: IsoDate;
  /** The restaurant of the « Créer » link: the one the filter keeps, else the form asks. */
  at: string | undefined;
}

/** A week with nothing planned: one quiet row, and a way to create a day on its Monday, or today. */
function EmptyWeek({ monday, today, at }: EmptyWeekProps) {
  const intl = useIntl();
  const date = emptyWeekCreateDate(monday, today);
  return (
    <p className={styles["empty"]}>
      <span>{intl.formatMessage(emptyWeekText)}</span>
      {date === undefined ? null : (
        <ButtonLink
          to="/staff/open"
          search={{ restaurant: at, date }}
          size="small"
          variant="ghost"
          aria-label={intl.formatMessage(createLabel, { date: formatLongDate(date) })}
        >
          {intl.formatMessage(createText)}
        </ButtonLink>
      )}
    </p>
  );
}
