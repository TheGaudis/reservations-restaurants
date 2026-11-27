import { useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import {
  agendaDateId,
  byWeek,
  dayName,
  isQuietDate,
  needsYear,
  type AgendaDate,
  type AgendaWeek,
} from "@/features/services/agenda";
import {
  nextWeekText,
  thisWeekText,
  todayText,
  tomorrowText,
  weekOfText,
} from "@/features/services/agenda-messages";
import { AgendaRow } from "@/features/services/AgendaRow";
import type { Tier } from "@/features/session/me";
import { formatDayLabel, formatDayMonth, formatShortDate } from "@/intl/dates";

import styles from "@/features/services/AgendaWeeks.module.css";

/** A restaurant shown in the agenda, and the column it keeps on a wide screen. */
interface Lane {
  slug: string;
  name: string;
}

interface AgendaWeeksProps {
  dates: readonly AgendaDate[];
  /** The restaurants shown, in their order: on a wide screen each keeps its column. */
  lanes: readonly Lane[];
  today: IsoDate;
  tier: Tier | null;
}

/**
 * Dates under the name of their week, each date written once with one row per restaurant open that day. On a wide
 * screen the date has its column and each restaurant always the same one, so that the eye runs down a date.
 */
export function AgendaWeeks({ dates, lanes, today, tier }: AgendaWeeksProps) {
  const lane = (slug: string) => Math.max(1, lanes.findIndex((one) => one.slug === slug) + 1);
  return byWeek(dates, today).map((week) => (
    <section key={week.monday} className={styles["week"]} data-lanes={lanes.length}>
      <div className={styles["weekHead"]}>
        <h3 className={styles["weekTitle"]}>
          <WeekTitle week={week} today={today} />
        </h3>
        {/* The names of the columns on a wide screen; each row says its restaurant to a screen reader. */}
        <span className={styles["laneNames"]} aria-hidden="true">
          {lanes.map((one) => (
            <span key={one.slug} className={styles["laneName"]} data-accent={accentOf(one.slug)}>
              {one.name}
            </span>
          ))}
        </span>
      </div>
      {week.dates.map((date) => (
        <div
          key={date.date}
          id={agendaDateId(date.date)}
          className={styles["date"]}
          data-quiet={isQuietDate(date) || undefined}
        >
          <h4 className={styles["dateTitle"]}>
            <DateTitle date={date.date} today={today} />
          </h4>
          <ul className={styles["rows"]}>
            {date.entries.map((entry) => (
              <li key={entry.service.id} data-lane={lane(entry.service.restaurant)}>
                <AgendaRow entry={entry} tier={tier} today={today} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  ));
}

/** « Cette semaine », « Semaine prochaine », « Semaine du 14 déc. ». */
function WeekTitle({ week, today }: { week: AgendaWeek; today: IsoDate }) {
  const intl = useIntl();
  if (week.name === "thisWeek") return intl.formatMessage(thisWeekText);
  if (week.name === "nextWeek") return intl.formatMessage(nextWeekText);
  const monday = formatDayMonth(week.monday);
  return intl.formatMessage(weekOfText, {
    monday: needsYear(week.monday, today) ? `${monday} ${week.monday.slice(0, 4)}` : monday,
  });
}

/** « Aujourd'hui  ven. 27 nov. », « Demain  sam. 28 nov. », or « Jeudi 3 décembre ». */
function DateTitle({ date, today }: { date: IsoDate; today: IsoDate }) {
  const intl = useIntl();
  const name = dayName(date, today);
  if (name === "date") {
    return <span className={styles["day"]}>{formatDayLabel(date, needsYear(date, today))}</span>;
  }
  return (
    <>
      <span className={styles["day"]}>
        {intl.formatMessage(name === "today" ? todayText : tomorrowText)}
      </span>
      <span className={styles["sub"]}>{formatShortDate(date)}</span>
    </>
  );
}
