import { Field } from "@base-ui/react/field";
import type { ReactNode, TextareaHTMLAttributes } from "react";

import { FieldShell, leaveField, useFieldMessages } from "@/ui/form/FieldShell";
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
  /** `off` for a text nobody types twice (a menu); none lets the browser decide. */
  autoComplete?: string | undefined;
  /** Key of the virtual keyboard; Enter adds a line, so « enter » unless the form says otherwise. */
  enterKeyHint?: TextareaHTMLAttributes<HTMLTextAreaElement>["enterKeyHint"] | undefined;
}

/**
 * Text of several lines bound to a string field of the form (the menu of a day). Enter adds a line: the form is
 * sent with its button.
 */
export function TextAreaField({
  label,
  description,
  placeholder,
  rows = 4,
  autoComplete,
  enterKeyHint,
}: TextAreaFieldProps) {
  const field = useFieldContext<string>();
  const messages = useFieldMessages(field);
  return (
    <FieldShell field={field} messages={messages} description={description}>
      <Field.Label className={styles["label"]}>{label}</Field.Label>
      <Field.Control
        render={<textarea rows={rows} autoComplete={autoComplete} enterKeyHint={enterKeyHint} />}
        placeholder={placeholder}
        className={`${styles["control"]} ${areaStyles["area"]}`}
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
