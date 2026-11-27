import { Link, useLocation } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import { dayOfMonth } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import {
  agendaDateId,
  anchorDate,
  dayName,
  isQuiet,
  isQuietDate,
  monthNeedsYear,
  monthsToShow,
  needsYear,
  ribbonDays,
  type AgendaDate,
  type AgendaMonth,
} from "@/features/services/agenda";
import { formatDayLabel, formatMonthName, formatShortWeekday } from "@/intl/dates";
import { formatList } from "@/intl/lists";
import { CheckIcon } from "@/ui/icons";
import { revealSideways } from "@/ui/reveal";

import styles from "@/features/services/AgendaRibbon.module.css";

const ribbonLabel = defineMessage({
  id: "agenda.ribbon.label",
  defaultMessage: "Aller à une date",
  description:
    "nom accessible de la bande des dates ouvertes au-dessus de l'agenda, dont chaque date mène à sa place dans la liste",
});

const shortTodayText = defineMessage({
  id: "agenda.ribbon.today",
  defaultMessage: "Auj.",
  description: "aujourd'hui, en abrégé, au lieu du jour de la semaine sur une date de la bande",
});

const dateLabel = defineMessage<{ date: string; services: string }>({
  id: "agenda.ribbon.date",
  defaultMessage: "{date} : {services}",
  description:
    "nom accessible d'une date de la bande, un lien vers cette date dans la liste (« jeudi 3 décembre : Aristide (commander) et Restaurant Pédagogique (réserver) »)",
});

const serviceLabel = defineMessage<{ restaurant: string; offer: string }>({
  id: "agenda.ribbon.service",
  defaultMessage:
    "{restaurant} ({offer, select, book {réserver} order {commander} booked {réservé} ordered {commandé} closed {clos} full {complet} soldOut {épuisé} other {plats bientôt annoncés}})",
  description:
    "un restaurant ouvert à une date de la bande et ce qu'on peut y faire, dans le nom accessible de la date (« Aristide (commander) »)",
});

interface AgendaRibbonProps {
  dates: readonly AgendaDate[];
  /** The months folded into one line: a date there unfolds its month on the way. */
  later: readonly AgendaMonth[];
  today: IsoDate;
}

/**
 * Every open date of the agenda in one line, the name of each month above its first date, to jump down the list: a
 * date is a link to its place in the list, which unfolds its month first when it is folded. The date the address
 * points at (the one jumped to, or the service one came back from) is marked, and brought into view sideways.
 */
export function AgendaRibbon({ dates, later, today }: AgendaRibbonProps) {
  const intl = useIntl();
  const current = anchorDate(useLocation({ select: (location) => location.hash }));
  return (
    <nav aria-label={intl.formatMessage(ribbonLabel)} className={styles["ribbon"]}>
      <ul className={styles["list"]}>
        {ribbonDays(dates).map(({ date, startsMonth, aloneInMonth, startsWeek }) => (
          <li
            key={date.date}
            ref={date.date === current ? revealSideways : undefined}
            className={styles["item"]}
            data-starts-week={startsWeek || undefined}
            data-starts-month={startsMonth || undefined}
            data-alone={aloneInMonth || undefined}
          >
            {startsMonth ? (
              <span className={styles["month"]} aria-hidden="true">
                {formatMonthName(date.date, monthNeedsYear(date.date, today))}
              </span>
            ) : null}
            <RibbonDate date={date} later={later} today={today} current={date.date === current} />
          </li>
        ))}
      </ul>
    </nav>
  );
}

interface RibbonDateProps {
  date: AgendaDate;
  later: readonly AgendaMonth[];
  today: IsoDate;
  current: boolean;
}

/** Weekday over day, then a mark per restaurant: faint when nothing can be done there, a check when one's own. */
function RibbonDate({ date, later, today, current }: RibbonDateProps) {
  const intl = useIntl();
  const label = intl.formatMessage(dateLabel, {
    date: formatDayLabel(date.date, needsYear(date.date, today)),
    services: formatList(
      date.entries.map((entry) =>
        intl.formatMessage(serviceLabel, { restaurant: entry.restaurantName, offer: entry.offer }),
      ),
      "conjunction",
    ),
  });
  return (
    <Link
      to="/"
      search={(previous) => ({
        ...previous,
        months: monthsToShow(date.date, later, previous.months),
      })}
      hash={agendaDateId(date.date)}
      replace
      resetScroll={false}
      // The router marks a link « active » (`aria-current="page"`) when the URL equals its own but for the hash, as
      // it does for every date shown in full: only the date jumped to, hash included, is current.
      activeOptions={{ exact: true, includeHash: true }}
      className={styles["date"]}
      aria-label={label}
      aria-current={current ? "true" : undefined}
      data-quiet={isQuietDate(date) || undefined}
    >
      <span className={styles["weekday"]}>
        {dayName(date.date, today) === "today"
          ? intl.formatMessage(shortTodayText)
          : formatShortWeekday(date.date)}
      </span>
      <span className={styles["day"]}>{dayOfMonth(date.date)}</span>
      <span className={styles["marks"]}>
        {date.entries.map((entry) => (
          <span
            key={entry.service.id}
            className={styles["mark"]}
            data-accent={accentOf(entry.service.restaurant)}
            data-quiet={isQuiet(entry.offer) || undefined}
            data-own={entry.booking === undefined ? undefined : true}
          >
            {entry.booking === undefined ? null : <CheckIcon />}
          </span>
        ))}
      </span>
    </Link>
  );
}
