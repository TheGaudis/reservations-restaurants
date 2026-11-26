// The euro format comes from `Intl` (U+00A0 before €): never write a space around an amount by hand.
import { defineMessage } from "react-intl";

import { intl } from "@/intl/intl";

const seatsMessage = defineMessage<{ count: number }>({
  id: "common.amount.seats",
  defaultMessage: "{count, plural, one {# couvert} other {# couverts}}",
  description: "nombre de couverts d'une réservation : 0 et 1 au singulier",
});

const seatsAndTotalMessage = defineMessage<{ seats: string; total: string }>({
  id: "common.amount.seatsAndTotal",
  defaultMessage: "{seats} — {total}",
  description: "couverts et montant d'une réservation (« 3 couverts — 16,00 € »)",
});

const liveTotalMessage = defineMessage<{ seats: string; total: string }>({
  id: "booking.form.total",
  defaultMessage: "{seats} · Total : {total}",
  description: "total en direct du formulaire de réservation (« 3 couverts · Total : 16,00 € »)",
});

/** « 12,50 € », from an amount in cents, as the backend stores every price. */
export function formatCents(cents: number): string {
  return intl.formatNumber(cents / 100, { format: "euro" });
}

/** « 0 couvert », « 1 couvert », « 2 couverts ». */
export function seatsText(count: number): string {
  return intl.formatMessage(seatsMessage, { count });
}

/** « 3 couverts — 16,00 € ». */
export function seatsAndTotalText(seats: number, total: number): string {
  return intl.formatMessage(seatsAndTotalMessage, {
    seats: seatsText(seats),
    total: formatCents(total),
  });
}

/** Live total of the booking form: « 3 couverts · Total : 16,00 € ». */
export function liveTotalText(seats: number, total: number): string {
  return intl.formatMessage(liveTotalMessage, {
    seats: seatsText(seats),
    total: formatCents(total),
  });
}

const portionsMessage = defineMessage<{ count: number }>({
  id: "common.amount.portions",
  defaultMessage: "{count, plural, one {# plat} other {# plats}}",
  description: "nombre de plats d'une commande à emporter : 0 et 1 au singulier",
});

/** « 1 plat », « 3 plats ». */
function portionsText(count: number): string {
  return intl.formatMessage(portionsMessage, { count });
}

/** « 3 plats — 13,50 € ». */
export function portionsAndTotalText(portions: number, total: number): string {
  return intl.formatMessage(seatsAndTotalMessage, {
    seats: portionsText(portions),
    total: formatCents(total),
  });
}
