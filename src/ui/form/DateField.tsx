import { useId } from "react";
import type { ReactNode } from "react";

import type { IsoDate } from "@/domain/paris";
import { DatePickerPopover } from "@/ui/calendar/DatePickerPopover";
import { leaveField, useFieldMessages } from "@/ui/form/FieldShell";
import { useFieldContext } from "@/ui/form/form-context";

import styles from "@/ui/form/Field.module.css";

// Round « ! » before an error message, as `FieldShell` draws it.
const MARK = "!";

export interface DateFieldProps {
  /** Visible label, which names the button that opens the calendar. */
  label: ReactNode;
  /** Help under the field, hidden while the field shows an error. */
  description?: ReactNode;
  /** What the field says while its value is `""`, no day chosen. */
  placeholder?: ReactNode;
  /** Today in Paris: earlier days cannot be chosen. */
  today: IsoDate;
  /** Day shown with a dot and « déjà ouvert »; it can still be chosen, the rules of the form refuse it. */
  isMarked?: ((iso: IsoDate) => boolean) | undefined;
  /** Accent of the calendar, rendered in a portal outside the column. */
  accent?: "r1" | "r2" | undefined;
}

/**
 * Day picked in a calendar, bound to a field of the form that holds an ISO day
 * (`<form.AppField name="date">{(f) => <f.DateField … />}</form.AppField>`).
 */
export function DateField({
  label,
  description,
  placeholder,
  today,
  isMarked,
  accent,
}: DateFieldProps) {
  const field = useFieldContext<IsoDate>();
  const messages = useFieldMessages(field);
  const id = useId();
  const labelId = useId();
  return (
    <div className={styles["field"]} data-invalid={messages.invalid ? "" : undefined}>
      <label id={labelId} htmlFor={id} className={styles["label"]}>
        {label}
      </label>
      <DatePickerPopover
        id={id}
        labelId={labelId}
        value={field.state.value}
        placeholder={placeholder}
        today={today}
        isMarked={isMarked}
        accent={accent}
        invalid={messages.invalid}
        describedBy={
          description === undefined
            ? messages.describedBy
            : [messages.describedBy, messages.helpId].filter(Boolean).join(" ")
        }
        onChange={(iso) => {
          // Picking a day leaves the field: its error shows at once.
          field.handleChange(iso);
          leaveField(field);
        }}
      />
      {messages.invalid ? (
        <div className={styles["error"]}>
          <span className={styles["mark"]} aria-hidden="true">
            {MARK}
          </span>
          <span id={messages.errorId}>{messages.error}</span>
        </div>
      ) : null}
      {description === undefined ? null : (
        <p id={messages.helpId} className={styles["help"]}>
          {description}
        </p>
      )}
    </div>
  );
}
