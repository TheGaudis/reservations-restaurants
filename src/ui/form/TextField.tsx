import { Field } from "@base-ui/react/field";
import type { ReactNode } from "react";

import { FieldShell, leaveField, useFieldMessages } from "@/ui/form/FieldShell";
import { useFieldContext } from "@/ui/form/form-context";

import styles from "@/ui/form/Field.module.css";

/** Attributes of the `<input>` a form may set; value, events, validity and native constraints belong to the field. */
export type InputProps = Omit<
  Field.Control.Props,
  | "name"
  | "value"
  | "defaultValue"
  | "onValueChange"
  | "onChange"
  | "onBlur"
  | "className"
  | "style"
  | "render"
  | "children"
  | "required"
  | "pattern"
  | "minLength"
  | "maxLength"
  | "aria-invalid"
  | "aria-describedby"
>;

export interface TextFieldProps extends InputProps {
  /** Visible label, tied to the input. */
  label: ReactNode;
  /** Keeps the label for assistive technologies only (the field of a dish line). */
  hideLabel?: boolean | undefined;
  /** Help under the field (« Pour vous envoyer la confirmation. »). */
  description?: ReactNode;
}

/**
 * Text input bound to a string field of the form (`<form.AppField name="name">{(f) => <f.TextField … />}`).
 * Other props (`type`, `placeholder`, `autoComplete`, `inputMode`, `spellCheck`) go to the input.
 */
export function TextField({
  label,
  hideLabel = false,
  description,
  ...inputProps
}: TextFieldProps) {
  const field = useFieldContext<string>();
  const messages = useFieldMessages(field);
  return (
    <FieldShell field={field} messages={messages} description={description}>
      <Field.Label className={hideLabel ? "visually-hidden" : styles["label"]}>{label}</Field.Label>
      <Field.Control
        {...inputProps}
        className={styles["control"]}
        value={field.state.value}
        onValueChange={(value) => {
          field.handleChange(value);
        }}
        onBlur={() => {
          leaveField(field);
        }}
        aria-describedby={messages.describedBy}
      />
    </FieldShell>
  );
}
