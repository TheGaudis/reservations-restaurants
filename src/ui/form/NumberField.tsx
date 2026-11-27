import { Field } from "@base-ui/react/field";
import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import type { InputHTMLAttributes, ReactNode } from "react";
import { defineMessage, useIntl } from "react-intl";

import { FieldShell, leaveField, useFieldMessages } from "@/ui/form/FieldShell";
import { useFieldContext } from "@/ui/form/form-context";

import styles from "@/ui/form/Field.module.css";
import numberStyles from "@/ui/form/NumberField.module.css";

const roleDescriptionMessage = defineMessage({
  id: "ui.numberField.roleDescription",
  defaultMessage: "champ numérique",
  description: "aria-roledescription du champ numérique (remplace « Number field » de Base UI)",
});

// Glyphs of the −/+ buttons; the buttons are named by `decrementLabel` and `incrementLabel`.
const MINUS = "−";
const PLUS = "+";
// An empty counter shows « 0 » in grey.
const PLACEHOLDER = "0";
// Whole numbers only; a typed fraction loses its decimals (2,7 → 2).
const WHOLE_NUMBER: Intl.NumberFormatOptions = {
  maximumFractionDigits: 0,
  roundingMode: "trunc",
  useGrouping: false,
};

/** A press on +, or ↑ / Page ↑ in the input. */
function isStepUp(details: BaseNumberField.Root.ChangeEventDetails) {
  if (details.reason === "increment-press") return true;
  const { event } = details;
  return (
    details.reason === "keyboard" &&
    event instanceof KeyboardEvent &&
    (event.key === "ArrowUp" || event.key === "PageUp")
  );
}

export interface NumberFieldProps {
  label: ReactNode;
  /** The quantity of a dish has no visible label (`aria-label="Quantité : {Nom}"`). */
  hideLabel?: boolean | undefined;
  description?: ReactNode;
  /** Name of the − button, in French (« Diminuer : Élèves », « Retirer une portion : Bowl »). */
  decrementLabel: string;
  /** Name of the + button (« Augmenter : Élèves », « Ajouter une portion : Bowl »). */
  incrementLabel: string;
  /** Lowest value of the buttons, the arrow keys and a typed value; defaults to 0. */
  min?: number | undefined;
  /** Highest value (remaining stock of a dish); none for the R1 counters, checked as a total. */
  max?: number | undefined;
  disabled?: boolean | undefined;
  /**
   * Id of the element that shows the error of this field outside it (message under the row of the
   * R1 counters): the field turns red and is described by that element, without a message of its
   * own.
   */
  errorShownBy?: string | undefined;
  /** Key of the virtual keyboard that sends the form (« Valider », « Envoyer »). */
  enterKeyHint?: InputHTMLAttributes<HTMLInputElement>["enterKeyHint"] | undefined;
}

/**
 * Whole number between − and + buttons, bound to a `number | null` field. An emptied field holds
 * `null`, shows nothing and counts as 0 for the form (counters of the bookings made before the
 * prices). The buttons stay out of the tab order (Base UI): the arrow keys step the value from the
 * keyboard.
 */
export function NumberField({
  label,
  hideLabel = false,
  description,
  decrementLabel,
  incrementLabel,
  min = 0,
  max,
  disabled = false,
  errorShownBy,
  enterKeyHint,
}: NumberFieldProps) {
  const intl = useIntl();
  const field = useFieldContext<number | null>();
  const shownHere = errorShownBy === undefined;
  const fieldMessages = useFieldMessages(field, shownHere);
  const describedBy =
    fieldMessages.invalid && !shownHere ? errorShownBy : fieldMessages.describedBy;
  return (
    <FieldShell
      field={field}
      messages={fieldMessages}
      description={description}
      disabled={disabled}
      errorHere={shownHere}
    >
      <BaseNumberField.Root
        value={field.state.value}
        onValueChange={(value, details) => {
          // Base UI seeds an empty field with 0 on the first step; empty counts as 0 here, so + goes to 1.
          const fromEmpty = field.state.value === null && isStepUp(details);
          field.handleChange(
            fromEmpty ? Math.min(Math.max(1, min), max ?? Number.POSITIVE_INFINITY) : value,
          );
        }}
        min={min}
        max={max}
        step={1}
        locale={intl.locale}
        format={WHOLE_NUMBER}
      >
        <Field.Label className={hideLabel ? "visually-hidden" : styles["label"]}>
          {label}
        </Field.Label>
        <BaseNumberField.Group className={numberStyles["group"]}>
          <BaseNumberField.Decrement className={numberStyles["step"]} aria-label={decrementLabel}>
            <span aria-hidden="true">{MINUS}</span>
          </BaseNumberField.Decrement>
          <BaseNumberField.Input
            className={`${styles["control"]} ${numberStyles["input"]}`}
            placeholder={PLACEHOLDER}
            enterKeyHint={enterKeyHint}
            aria-roledescription={intl.formatMessage(roleDescriptionMessage)}
            aria-describedby={describedBy}
            onBlur={() => {
              leaveField(field);
            }}
          />
          <BaseNumberField.Increment className={numberStyles["step"]} aria-label={incrementLabel}>
            <span aria-hidden="true">{PLUS}</span>
          </BaseNumberField.Increment>
        </BaseNumberField.Group>
      </BaseNumberField.Root>
    </FieldShell>
  );
}
