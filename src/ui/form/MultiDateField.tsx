import { useId } from "react";
import type { ReactNode } from "react";
import { defineMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import { formatLongDate, formatShortDate } from "@/intl/dates";
import { MultiDateCalendar } from "@/ui/calendar/MultiDateCalendar";
import { ErrorMark, leaveField, useFieldMessages } from "@/ui/form/FieldShell";
import { useFieldContext } from "@/ui/form/form-context";
import { CloseIcon } from "@/ui/icons";

import fieldStyles from "@/ui/form/Field.module.css";
import styles from "@/ui/form/MultiDateField.module.css";

const countMessage = defineMessage<{ count: number }>({
  id: "ui.multiDate.count",
  defaultMessage: "{count, plural, =0 {Aucun jour choisi.} one {# jour :} other {# jours :}}",
  description: "sous le calendrier à plusieurs dates : nombre de jours choisis, avant leur liste",
});
const removeLabel = defineMessage<{ date: string }>({
  id: "ui.multiDate.remove",
  defaultMessage: "Retirer le {date}",
  description:
    "nom accessible du bouton × d'un jour choisi sous le calendrier à plusieurs dates (« Retirer le mardi 1 décembre 2026 »)",
});

export interface MultiDateFieldProps {
  /** Visible label, which names the calendar. */
  label: ReactNode;
  /** Today in Paris: earlier days cannot be chosen. */
  today: IsoDate;
  /** A day whose month the calendar opens on; absent, that of the first chosen day, else of today. */
  initialMonth?: IsoDate | undefined;
  /** Days that cannot be chosen, marked « déjà pris ». */
  isTaken: (iso: IsoDate) => boolean;
}

/**
 * Several days picked in a month calendar, then listed in date order, each with a button that removes it; bound to a
 * field of the form that holds an array of ISO days
 * (`<form.AppField name="dates">{(f) => <f.MultiDateField … />}</form.AppField>`).
 */
export function MultiDateField({ label, today, initialMonth, isTaken }: MultiDateFieldProps) {
  const intl = useIntl();
  const field = useFieldContext<IsoDate[]>();
  const messages = useFieldMessages(field);
  const labelId = useId();
  const dates = field.state.value;
  const change = (next: IsoDate[]) => {
    field.handleChange(next.toSorted());
  };
  return (
    <div className={fieldStyles["field"]} data-invalid={messages.invalid ? "" : undefined}>
      <p id={labelId} className={fieldStyles["label"]}>
        {label}
      </p>
      <MultiDateCalendar
        value={dates}
        today={today}
        initialMonth={initialMonth}
        isTaken={isTaken}
        labelledBy={labelId}
        describedBy={messages.describedBy}
        onToggle={(iso) => {
          change(dates.includes(iso) ? dates.filter((chosen) => chosen !== iso) : [...dates, iso]);
        }}
        onBlur={() => {
          leaveField(field);
        }}
      />
      {messages.invalid ? (
        <div className={fieldStyles["error"]}>
          <ErrorMark />
          <span id={messages.errorId}>{messages.error}</span>
        </div>
      ) : null}
      <div className={styles["chosen"]}>
        <p className={styles["count"]}>
          {intl.formatMessage(countMessage, { count: dates.length })}
        </p>
        {dates.length === 0 ? null : (
          <ul className={styles["dates"]}>
            {dates.map((iso) => (
              <li key={iso} className={styles["date"]}>
                <span>{formatShortDate(iso)}</span>
                <button
                  type="button"
                  className={styles["remove"]}
                  aria-label={intl.formatMessage(removeLabel, { date: formatLongDate(iso) })}
                  onClick={() => {
                    change(dates.filter((chosen) => chosen !== iso));
                  }}
                >
                  <CloseIcon />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
