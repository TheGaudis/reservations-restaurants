import { Field } from "@base-ui/react/field";
import { useSelector, type AnyFieldApi, type AnyFormApi } from "@tanstack/react-form";
import { useId } from "react";
import type { ReactNode } from "react";

import { errorText } from "@/ui/form/errors";

import styles from "@/ui/form/Field.module.css";

/**
 * Error state of a pre-bound field and the ids of its messages. TanStack Form owns validity: Base UI only receives
 * `invalid`, never a `validate` or a native constraint (`required`, `pattern`). The field shows its error once it
 * lost the focus, or once the form was submitted; `shownOnBlur: false` waits for the submit (a field whose
 * message is shown by another element, which does not know when the field lost the focus).
 *
 * `describedBy` goes on the control: Base UI appends the ids of `Field.Description` and
 * `Field.Error` in mount order (help first), and puts the ids it receives in front, without
 * duplicates. The control is thus described by the error, then the help.
 */
export function useFieldMessages(field: AnyFieldApi, shownOnBlur = true) {
  const id = useId();
  const submitted = useSubmitted(field.form);
  const { isValid, isBlurred, errors } = field.state.meta;
  const errorId = `${id}-error`;
  const invalid = !isValid && (submitted || (shownOnBlur && isBlurred));
  return {
    invalid,
    error: errorText(errors),
    errorId,
    helpId: `${id}-help`,
    describedBy: invalid ? errorId : undefined,
  };
}

/**
 * Whether the form was submitted at least once: from then on every field shows its error. Before, a field shows it
 * once it lost the focus (`useFieldMessages`).
 */
export function useSubmitted(form: Pick<AnyFormApi, "store">): boolean {
  return useSelector(form.store, (state) => state.submissionAttempts > 0);
}

/**
 * `onBlur` of every field, in place of TanStack's `handleBlur`. Before a submit, the blur checks the form, so that
 * the field shows its error. After one, it only marks the field: TanStack would check the form again, and a check
 * that finds nothing clears the refusals of the backend (`setServerErrors`) as soon as the focus moves to them.
 */
export function leaveField(field: AnyFieldApi): void {
  if (field.form.state.submissionAttempts === 0) {
    field.handleBlur();
    return;
  }
  field.setMeta((meta) => ({ ...meta, isTouched: true, isBlurred: true }));
}

type FieldMessages = ReturnType<typeof useFieldMessages>;

/**
 * Red round « ! » before an error message. It stays outside the element that `aria-describedby`
 * reads: the error text is the message alone.
 */
export function ErrorMark() {
  return (
    <span className={styles["mark"]} aria-hidden="true">
      !
    </span>
  );
}

interface FieldShellProps {
  field: AnyFieldApi;
  messages: FieldMessages;
  /** Help under the field, hidden while the field shows an error. */
  description?: ReactNode;
  disabled?: boolean | undefined;
  /** False when another element shows the error of the field (`errorShownBy` of `NumberField`). */
  errorHere?: boolean;
  /** Label and control. */
  children: ReactNode;
}

/** `Field.Root` of a pre-bound field around its label and control, then its error and help. */
export function FieldShell({
  field,
  messages,
  description,
  disabled = false,
  errorHere = true,
  children,
}: FieldShellProps) {
  return (
    <Field.Root
      name={field.name}
      invalid={messages.invalid}
      touched={field.state.meta.isTouched}
      dirty={field.state.meta.isDirty}
      disabled={disabled}
      className={styles["field"]}
    >
      {children}
      {messages.invalid && errorHere ? (
        <div className={styles["error"]}>
          <ErrorMark />
          <Field.Error match id={messages.errorId}>
            {messages.error}
          </Field.Error>
        </div>
      ) : null}
      {description === undefined ? null : (
        <Field.Description id={messages.helpId} className={styles["help"]}>
          {description}
        </Field.Description>
      )}
    </Field.Root>
  );
}
