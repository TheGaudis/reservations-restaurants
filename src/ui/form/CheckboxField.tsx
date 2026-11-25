import { Checkbox } from "@base-ui/react/checkbox";
import { Field } from "@base-ui/react/field";
import { useId } from "react";
import type { ReactNode } from "react";

import { FieldShell, leaveField, useFieldMessages } from "@/ui/form/FieldShell";
import { useFieldContext } from "@/ui/form/form-context";
import { CheckIcon } from "@/ui/icons";

import styles from "@/ui/form/CheckboxField.module.css";

export interface CheckboxFieldProps {
  /** Visible text beside the box (« Ticket restaurant »). */
  label: ReactNode;
  /**
   * Name that replaces the visible text for assistive technologies (« Plat 1 : au prix d'un ticket
   * restaurant »).
   */
  "aria-label"?: string | undefined;
  disabled?: boolean | undefined;
}

/**
 * Check box bound to a boolean field; the whole label is clickable, 48 px high. A form that reacts
 * to it (the price disabled by « Ticket restaurant ») reads the value with `form.Subscribe`.
 */
export function CheckboxField({
  label,
  "aria-label": ariaLabel,
  disabled = false,
}: CheckboxFieldProps) {
  const field = useFieldContext<boolean>();
  const fieldMessages = useFieldMessages(field);
  // Base UI names the box by the label element; a name of its own needs `aria-labelledby`, which
  // wins. A native button takes the label's `for`: the hidden input of the form value gets no label
  // (one control per name).
  const nameId = useId();
  return (
    <FieldShell field={field} messages={fieldMessages} disabled={disabled}>
      <Field.Label className={styles["check"]}>
        <Checkbox.Root
          nativeButton
          render={(props) => <button {...props} type="button" />}
          checked={field.state.value}
          onCheckedChange={(checked) => {
            field.handleChange(checked);
          }}
          onBlur={() => {
            leaveField(field);
          }}
          aria-labelledby={ariaLabel === undefined ? undefined : nameId}
          aria-describedby={fieldMessages.describedBy}
          className={styles["box"]}
        >
          <Checkbox.Indicator className={styles["indicator"]}>
            <CheckIcon />
          </Checkbox.Indicator>
        </Checkbox.Root>
        {label}
      </Field.Label>
      {ariaLabel === undefined ? null : (
        <span id={nameId} hidden>
          {ariaLabel}
        </span>
      )}
    </FieldShell>
  );
}
