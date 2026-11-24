import { useSelector } from "@tanstack/react-form";

import { Alert } from "@/ui/feedback/Alert";
import { useFormContext } from "@/ui/form/form-context";

// TanStack Form keeps the `form` part of `{ form, fields }` as the form's own error and hands `fields` to the fields.
function formMessage(onServer: unknown): string {
  return typeof onServer === "string" ? onServer : "";
}

/**
 * The refusal of a submit that is about no field in particular (`setFormError` of `ui/form/errors.ts`), announced
 * to assistive technologies. Placed above the submit button, inside `Form`. Renders nothing without one.
 */
export function FormAlert() {
  const form = useFormContext();
  const message = useSelector(form.store, (state) => formMessage(state.errorMap.onServer));
  return message === "" ? null : (
    <Alert variant="note" live="alert">
      {message}
    </Alert>
  );
}
