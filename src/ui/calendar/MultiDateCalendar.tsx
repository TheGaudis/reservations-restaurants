import { useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";
import type { IntlShape } from "react-intl";

import {
  addDays,
  addMonthsClamped,
  firstOfMonth,
  isSameMonth,
  isWeekend,
  keyTargetIso,
  monthCells,
  utcTime,
} from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import { formatLongDate, formatMonthLabel } from "@/intl/dates";
import { intl as appIntl } from "@/intl/intl";
import { CalendarHeader } from "@/ui/calendar/CalendarHeader";

import styles from "@/ui/calendar/MultiDateCalendar.module.css";

const takenMessage = defineMessage({
  id: "ui.multiDate.taken",
  defaultMessage: "déjà pris",
  description:
    "légende de la marque d'un jour qui ne peut plus être choisi (il a déjà un service), et suffixe de son nom accessible",
});
const pastMessage = defineMessage({
  id: "ui.multiDate.past",
  defaultMessage: "passé",
  description: "suffixe du nom accessible d'un jour passé du calendrier à plusieurs dates",
});
const partMessage = defineMessage<{ text: string; part: string }>({
  id: "ui.multiDate.part",
  defaultMessage: "{text}, {part}",
  description:
    "une partie du nom accessible d'un jour du calendrier à plusieurs dates, après une virgule",
});

// « L M M J V S D »: narrow names of the days of a week that starts on a Monday.
const WEEKDAYS = Array.from({ length: 7 }, (_, index) => {
  const iso = addDays("2026-10-05", index);
  return {
    iso,
    initial: appIntl.formatDate(utcTime(iso), { weekday: "narrow", timeZone: "UTC" }),
  };
});

export interface MultiDateCalendarProps {
  /** The chosen days. */
  value: readonly IsoDate[];
  /** A day was pressed: it is added, or removed when it was chosen. */
  onToggle: (iso: IsoDate) => void;
  /** Today in Paris: earlier days cannot be chosen. */
  today: IsoDate;
  /** A day whose month the calendar opens on; absent, that of the first chosen day, else of today. */
  initialMonth?: IsoDate | undefined;
  /** Days that cannot be chosen, marked « déjà pris ». */
  isTaken: (iso: IsoDate) => boolean;
  /** Id of the label that names the calendar. */
  labelledBy: string;
  /** The ids of the error of the field. */
  describedBy?: string | undefined;
  /** The focus left a day for somewhere outside the calendar. */
  onBlur?: (() => void) | undefined;
}

/** « {date longue}[, déjà pris][, passé] ». */
function dayLabel(iso: IsoDate, taken: boolean, past: boolean, intl: IntlShape): string {
  let label = formatLongDate(iso);
  for (const [applies, part] of [
    [taken, takenMessage],
    [past, pastMessage],
  ] as const) {
    if (applies) {
      label = intl.formatMessage(partMessage, { text: label, part: intl.formatMessage(part) });
    }
  }
  return label;
}

/** The only day reached with Tab in `month`: the first chosen one, else today when shown, else the 1st. */
function tabStopOf(month: IsoDate, value: readonly IsoDate[], today: IsoDate): IsoDate {
  const chosen = value.toSorted().find((iso) => isSameMonth(iso, month));
  if (chosen !== undefined) return chosen;
  if (isSameMonth(today, month)) return today;
  return firstOfMonth(month);
}

/**
 * A month of days to choose several of: each day is a toggle button (`aria-pressed`). Past days and taken days
 * cannot be chosen; weekends can, drawn quieter. ‹ › change the month. One Tab stop; the arrow keys, Home, End and
 * Page ↑ ↓ move the focus, into the next month when needed; Enter or Space presses the day.
 */
export function MultiDateCalendar({
  value,
  onToggle,
  today,
  initialMonth,
  isTaken,
  labelledBy,
  describedBy,
  onBlur,
}: MultiDateCalendarProps) {
  const intl = useIntl();
  const monthLabelId = useId();
  const [month, setMonth] = useState(() =>
    firstOfMonth(initialMonth ?? value.toSorted()[0] ?? today),
  );
  // A day reached by a key in another month: it takes the focus once its button is drawn.
  const pendingFocus = useRef<IsoDate | null>(null);
  const stop = tabStopOf(month, value, today);
  const weeks = monthCells(month);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, iso: IsoDate) {
    const target = keyTargetIso(event.key, iso);
    if (target === null) return;
    event.preventDefault();
    if (isSameMonth(target, month)) {
      event.currentTarget
        .closest("table")
        ?.querySelector<HTMLButtonElement>(`button[data-iso="${target}"]`)
        ?.focus();
      return;
    }
    pendingFocus.current = target;
    setMonth(firstOfMonth(target));
  }

  return (
    // A <fieldset> is a group, named by the label of the field.
    <fieldset
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={styles["calendar"]}
    >
      <CalendarHeader
        view="month"
        variant="picker"
        label={formatMonthLabel(month)}
        labelId={monthLabelId}
        onPrevious={() => {
          setMonth(addMonthsClamped(month, -1));
        }}
        onNext={() => {
          setMonth(addMonthsClamped(month, 1));
        }}
      />
      <table className={styles["grid"]} aria-labelledby={monthLabelId}>
        <thead aria-hidden="true">
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th key={weekday.iso} className={styles["weekday"]}>
                {weekday.initial}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 6 }, (_, week) => weeks.slice(week * 7, week * 7 + 7)).map(
            (days) => (
              <tr key={days[0]?.iso}>
                {days.map((cell) => {
                  if (!cell.inMonth) {
                    return <td key={cell.iso} aria-hidden="true" className={styles["square"]} />;
                  }
                  const past = cell.iso < today;
                  const taken = isTaken(cell.iso);
                  const chosen = value.includes(cell.iso);
                  const blocked = past || (taken && !chosen);
                  return (
                    <td key={cell.iso} className={styles["square"]}>
                      <button
                        type="button"
                        ref={(button) => {
                          if (button !== null && pendingFocus.current === cell.iso) {
                            pendingFocus.current = null;
                            button.focus();
                          }
                        }}
                        data-iso={cell.iso}
                        tabIndex={cell.iso === stop ? 0 : -1}
                        aria-pressed={chosen}
                        aria-disabled={blocked || undefined}
                        aria-label={dayLabel(cell.iso, taken, past, intl)}
                        aria-current={cell.iso === today ? "date" : undefined}
                        data-today={cell.iso === today || undefined}
                        data-taken={taken || undefined}
                        data-weekend={isWeekend(cell.iso) || undefined}
                        className={styles["day"]}
                        onClick={() => {
                          if (!blocked) onToggle(cell.iso);
                        }}
                        onKeyDown={(event) => {
                          handleKeyDown(event, cell.iso);
                        }}
                        onBlur={(event) => {
                          const calendar = event.currentTarget.closest("fieldset");
                          if (onBlur !== undefined && !calendar?.contains(event.relatedTarget)) {
                            onBlur();
                          }
                        }}
                      >
                        <span aria-hidden="true">{cell.day}</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ),
          )}
        </tbody>
      </table>
      <p className={styles["legend"]}>
        <span aria-hidden="true" className={styles["takenMark"]} />
        <FormattedMessage {...takenMessage} />
      </p>
    </fieldset>
  );
}
