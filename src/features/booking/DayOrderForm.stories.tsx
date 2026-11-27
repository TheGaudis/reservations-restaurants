import { userEvent } from "storybook/test";

import { DayOrderForm } from "@/features/booking/DayOrderForm";
import { myOrder } from "@/test/bookings";
import { itemsService } from "@/test/services";

import preview from "../../../.storybook/preview";

// The list of a takeaway day as the order form, one story per state. Sending is refused: the stories show states.

const day = itemsService();
const order = myOrder(day);
const submitText = { id: "order.form.submit", defaultMessage: "Commander" } as const;

const meta = preview.meta({
  component: DayOrderForm,
  args: {
    items: day.detail.items,
    held: null,
    submitText,
    onSubmit: () => Promise.resolve(null),
  },
  globals: { accent: "r2" },
});

/** Nothing chosen yet: the bar is not stuck, it says so. */
export const Empty = meta.story();

/** Two lasagne, the second still without its filling: « à choisir » on its row, « 1 choix à faire » in the bar. */
export const ChoiceToMake = meta.story({
  play: async ({ canvas }) => {
    const add = canvas.getByRole("button", { name: "Ajouter une portion : Lasagnes" });
    await userEvent.click(add);
    await userEvent.click(add);
    const [fries] = canvas.getAllByRole("radio", { name: "Frites" });
    if (fries !== undefined) await userEvent.click(fries);
  },
});

/** Sent with a filling missing: the row turns to the error, the focus goes to it. */
export const ChoiceMissingSent = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Ajouter une portion : Lasagnes" }));
    await userEvent.click(canvas.getByRole("button", { name: "Commander" }));
  },
});

/** An order being changed: its portions one row each, the bar saving it, the way out under it. */
export const Changing = meta.story({
  args: {
    held: { lines: order.detail.lines, observation: "" },
    submitText: { id: "order.form.save", defaultMessage: "Enregistrer" } as const,
    dismiss: "Garder ma commande",
  },
});
