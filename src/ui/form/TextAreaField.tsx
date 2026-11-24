import { Field } from "@base-ui/react/field";
import type { ReactNode } from "react";

import { FieldShell, useFieldMessages } from "@/ui/form/FieldShell";
import { useFieldContext } from "@/ui/form/form-context";

import styles from "@/ui/form/Field.module.css";
import areaStyles from "@/ui/form/TextAreaField.module.css";

export interface TextAreaFieldProps {
  /** Visible label, tied to the text area. */
  label: ReactNode;
  /** Help under the field. */
  description?: ReactNode;
  placeholder?: string | undefined;
  /** Lines shown before the text area scrolls; it can be made taller by hand. */
  rows?: number | undefined;
}

/**
 * Text of several lines bound to a string field of the form (the menu of a day). Enter adds a line: the form is
 * sent with its button.
 */
export function TextAreaField({ label, description, placeholder, rows = 4 }: TextAreaFieldProps) {
  const field = useFieldContext<string>();
  const messages = useFieldMessages(field);
  return (
    <FieldShell field={field} messages={messages} description={description}>
      <Field.Label className={styles["label"]}>{label}</Field.Label>
      <Field.Control
        render={<textarea rows={rows} />}
        placeholder={placeholder}
        className={`${styles["control"]} ${areaStyles["area"]}`}
        value={field.state.value}
        onValueChange={(value) => {
          field.handleChange(value);
        }}
        onBlur={field.handleBlur}
        aria-describedby={messages.describedBy}
      />
    </FieldShell>
  );
}
