import type { AnyFormApi } from "@tanstack/react-form";
import type { ReactNode } from "react";
import { defineMessage, useIntl, type IntlShape, type MessageDescriptor } from "react-intl";

import { orderTotal, portionPrices, portionsAvailable } from "@/domain/pricing";
import { orderRefusal } from "@/features/booking/order-errors";
import {
  orderDefaults,
  orderLines,
  orderProblems,
  type OrderLineInput,
  type OrderValues,
} from "@/features/booking/order-rules";
import { OrderLines } from "@/features/booking/OrderLines";
import type { PublicItem } from "@/features/services/services-query";
import { formatCents } from "@/intl/amounts";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/booking/OrderForm.module.css";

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
// The button says its amount, or only its action while nothing is chosen (`empty: "yes"`).
export const orderSubmit = defineMessage<{ empty: "yes" | "no"; total: string }>({
  id: "order.form.submit",
  defaultMessage: "{empty, select, yes {Commander} other {Commander · {total}}}",
  description:
    "bouton qui envoie une commande à emporter, avec son montant quand un plat est choisi (« Commander · 9,00 € »)",
});
export const updateSubmit = defineMessage<{ empty: "yes" | "no"; total: string }>({
  id: "order.form.save",
  defaultMessage: "{empty, select, yes {Enregistrer} other {Enregistrer · {total}}}",
  description:
    "bouton qui enregistre la modification d'une commande, avec son montant quand un plat est choisi",
});
export const nothingOrdered = defineMessage({
  id: "order.form.empty",
  defaultMessage: "Choisissez au moins un plat.",
  description: "formulaire de commande envoyé sans aucune portion",
});

/** What the order form sends. */
export interface OrderInput {
  lines: OrderLineInput[];
  observation: string;
}

/** An order being changed: its lines with their prices and choices, and its remark. */
interface HeldOrder {
  lines: readonly {
    itemId: PublicItem["id"];
    quantity: number;
    unitPrice: number;
    selections: { groupId: string; choiceIds: string[] }[];
  }[];
  observation: string;
}

/**
 * Shows a refusal of the backend: a sold-out item under the quantities of its lines, a remark too long under it,
 * anything else above the button. The form keeps what was chosen.
 */
export function reportOrderRefusal(
  intl: IntlShape,
  formApi: AnyFormApi,
  error: unknown,
  values: OrderValues,
  items: readonly PublicItem[],
): void {
  const refusal = orderRefusal(
    intl,
    error,
    (itemId) => items.find((item) => item.id === itemId)?.name,
  );
  if (refusal.itemId !== null) {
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

interface OrderFormProps {
  /** The items of the day with the portions they have left. */
  items: readonly PublicItem[];
  /** The order being changed; `null` for a new one. */
  held: HeldOrder | null;
  /** The button's text, from the amount (« Commander · {total} »), without it while nothing is chosen. */
  submitText: MessageDescriptor;
  /** Sends the order; throws the refusal of the backend. */
  onSubmit: (input: OrderInput) => Promise<unknown>;
  /** Beside the button: the way out without saving, when an order is changed. */
  dismiss?: ReactNode;
}

/**
 * The order of a takeaway day: the items with their quantities and choices, a remark, and a button that states the
 * amount. The amount shown is computed here; the backend computes the one it stores.
 */
export function OrderForm({ items, held, submitText, onSubmit, dismiss }: OrderFormProps) {
  const intl = useIntl();
  const available = portionsAvailable(items, held === null ? [] : held.lines);
  const prices = portionPrices(items, held === null ? [] : held.lines);
  const form = useAppForm({
    defaultValues: orderDefaults(items, held),
    validators: {
      onDynamic: ({ value }: { value: OrderValues }) =>
        orderProblems(intl, value, items, available),
    },
    onSubmit: async ({ value, formApi }) => {
      const lines = orderLines(value, items);
      if (lines.length === 0) {
        setFormError(formApi, intl.formatMessage(nothingOrdered));
        return;
      }
      try {
        await onSubmit({ lines, observation: value.observation.trim() });
      } catch (error) {
        reportOrderRefusal(intl, formApi, error, value, items);
      }
    },
  });
  return (
    <Form form={form} className={styles["form"]}>
      <OrderLines form={form} fields={{ lines: "lines" }} items={items} available={available} />
      <form.AppField name="observation">
        {(field) => (
          <field.TextField
            autoComplete="off"
            enterKeyHint="send"
            label={intl.formatMessage(observationLabel)}
            placeholder={intl.formatMessage(observationPlaceholder)}
          />
        )}
      </form.AppField>
      <form.FormAlert />
      <Actions>
        <form.Subscribe
          selector={(state) => {
            const lines = orderLines(state.values, items);
            return intl.formatMessage(submitText, {
              empty: lines.length === 0 ? "yes" : "no",
              total: formatCents(orderTotal(lines, prices)),
            });
          }}
        >
          {(label) => <form.SubmitButton>{label}</form.SubmitButton>}
        </form.Subscribe>
        {dismiss}
      </Actions>
    </Form>
  );
}
