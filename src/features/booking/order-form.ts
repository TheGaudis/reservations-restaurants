import type { AnyFormApi } from "@tanstack/react-form";
import { defineMessage, type IntlShape } from "react-intl";

import { orderRefusal } from "@/features/booking/order-errors";
import type { OrderLineInput, OrderValues } from "@/features/booking/order-rules";
import type { PublicItem } from "@/features/services/services-query";
import { setFormError, setServerErrors } from "@/ui/form/errors";

// What the order forms share: the diner's on the page of a day, and the one staff fill for someone else.

export const observationLabel = defineMessage({
  id: "order.form.observation.label",
  defaultMessage: "Remarque (facultatif)",
  description: "libellé du champ remarque d'une commande à emporter",
});
export const observationPlaceholder = defineMessage({
  id: "order.form.observation.placeholder",
  defaultMessage: "Ex. allergie, heure de passage…",
  description: "exemple du champ remarque d'une commande à emporter",
});
export const nothingOrdered = defineMessage({
  id: "order.form.empty",
  defaultMessage: "Choisissez au moins un plat.",
  description: "formulaire de commande envoyé sans aucune portion",
});

/** What an order form sends. */
export interface OrderInput {
  lines: OrderLineInput[];
  observation: string;
}

/**
 * Shows a refusal of the backend: a sold-out item under the quantities of its lines (`perLine`), or above the button
 * where the form has no quantity field; a remark too long under it; anything else above the button. The form keeps
 * what was chosen.
 */
export function reportOrderRefusal(
  intl: IntlShape,
  formApi: AnyFormApi,
  error: unknown,
  values: OrderValues,
  items: readonly PublicItem[],
  perLine = true,
): void {
  const refusal = orderRefusal(
    intl,
    error,
    (itemId) => items.find((item) => item.id === itemId)?.name,
  );
  if (refusal.itemId !== null && perLine) {
    const fields: Record<string, string> = {};
    values.lines.forEach((line, index) => {
      if (line.itemId === refusal.itemId && (line.quantity ?? 0) > 0) {
        fields[`lines[${String(index)}].quantity`] = refusal.message;
      }
    });
    setServerErrors(formApi, fields);
  } else if (refusal.field === "observation") {
    setServerErrors(formApi, { observation: refusal.message });
  } else {
    setFormError(formApi, refusal.message);
  }
}
