import { useSelector } from "@tanstack/react-form";
import type { ReactNode } from "react";

import { Button } from "@/ui/button/Button";
import { useFormContext } from "@/ui/form/form-context";

export interface SubmitButtonProps {
  /** « Confirmer la réservation », « Ouvrir ce jour »… */
  children: ReactNode;
  /**
   * Label while the form sends (« Ouverture en cours… », « Enregistrement… »); defaults to « Envoi
   * en cours… ».
   */
  pendingLabel?: ReactNode;
}

/**
 * Primary submit button of a form (`<form.SubmitButton>` inside `Form`). While `onSubmit` runs (it
 * awaits the mutation), the button is busy: `aria-busy`, waiting label, clicks ignored, focus kept
 * on it.
 */
export function SubmitButton({ children, pendingLabel }: SubmitButtonProps) {
  const form = useFormContext();
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  return (
    <Button
      type="submit"
      variant="primary"
      busy={isSubmitting}
      busyLabel={pendingLabel}
      // A press would blur the field being typed in: its error would show and push the button down before the
      // release, and the click would be lost. The field keeps the focus; the submit shows every error anyway.
      onMouseDown={(event) => {
        event.preventDefault();
      }}
    >
      {children}
    </Button>
  );
}
