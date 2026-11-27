import { Link } from "@tanstack/react-router";
import { useIntl } from "react-intl";

import { dayOfMonth } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import { foldAgenda, type AgendaDate, type AgendaMonth } from "@/features/services/agenda";
import {
  hideMonthText,
  monthSummaryText,
  showMonthText,
} from "@/features/services/agenda-messages";
import { AgendaRibbon } from "@/features/services/AgendaRibbon";
import { AgendaWeeks } from "@/features/services/AgendaWeeks";
import type { Tier } from "@/features/session/me";
import { formatDayMonth, formatMonthLabel } from "@/intl/dates";
import { ExpandLessIcon, ExpandMoreIcon } from "@/ui/icons";

import styles from "@/features/services/AgendaList.module.css";

interface AgendaListProps {
  dates: readonly AgendaDate[];
  /** The restaurants shown, in their order: on a wide screen each keeps its column. */
  lanes: readonly { slug: string; name: string }[];
  today: IsoDate;
  tier: Tier | null;
  /** Months unfolded, from the URL (« 2026-12 »). */
  unfolded: readonly string[];
}

/**
 * The agenda: every open date in a ribbon to jump down the list, then the coming weeks in full (`foldAgenda` says how far), then every later month as one line, a link that
 * unfolds it into the same rows and keeps it unfolded in the URL.
 */
export function AgendaList({ dates, lanes, today, tier, unfolded }: AgendaListProps) {
  const { near, later } = foldAgenda(dates);
  return (
    <div className={styles["agenda"]}>
      <AgendaRibbon dates={dates} later={later} today={today} />
      <AgendaWeeks dates={near} lanes={lanes} today={today} tier={tier} />
      {later.map((month) => (
        <Month
          key={month.month}
          month={month}
          unfolded={unfolded}
          lanes={lanes}
          today={today}
          tier={tier}
        />
      ))}
    </div>
  );
}

interface MonthProps extends Omit<AgendaListProps, "dates"> {
  month: AgendaMonth;
}

/** « Décembre 2026 · 11 services, du 5 au 19 déc. · Afficher », and its dates once unfolded. */
function Month({ month, unfolded, lanes, today, tier }: MonthProps) {
  const intl = useIntl();
  const open = unfolded.includes(month.month);
  const { first, last } = month;
  return (
    <section className={styles["month"]} data-open={open || undefined}>
      <Link
        to="/"
        search={(previous) => ({
          ...previous,
          months: open
            ? (previous.months ?? []).filter((one) => one !== month.month)
            : [...(previous.months ?? []), month.month],
        })}
        replace
        resetScroll={false}
        className={styles["toggle"]}
        aria-expanded={open}
        data-month={month.month}
      >
        <span className={styles["monthText"]}>
          <span className={styles["monthName"]}>{formatMonthLabel(first)}</span>
          <span className={styles["summary"]}>
            {intl.formatMessage(monthSummaryText, {
              count: month.count,
              single: first === last ? "yes" : "no",
              first: dayOfMonth(first),
              last: formatDayMonth(last),
            })}
          </span>
        </span>
        <span className={styles["action"]}>
          {intl.formatMessage(open ? hideMonthText : showMonthText)}
          {open ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        </span>
      </Link>
      {open ? <AgendaWeeks dates={month.dates} lanes={lanes} today={today} tier={tier} /> : null}
    </section>
  );
}
