import { userEvent } from "storybook/test";

import { OrderForm, orderSubmit, updateSubmit } from "@/features/booking/OrderForm";
import { myOrder } from "@/test/bookings";
import { itemsService } from "@/test/services";

import preview from "../../../.storybook/preview";

// The order form of a takeaway day. Its submit is refused: the stories show states.

const service = itemsService();
const order = myOrder(service, { observation: "Sans gluten" });

const meta = preview.meta({
  component: OrderForm,
  args: {
    items: service.detail.items,
    held: null,
    submitText: orderSubmit,
    onSubmit: () => Promise.resolve(null),
  },
  globals: { accent: "r2" },
});

/** A new order: each item with its portions left, the sold-out one without a quantity. */
export const Empty = meta.story();

/** Two lasagne: the filling opens under them. */
export const WithOptions = meta.story({
  play: async ({ canvas }) => {
    const more = canvas.getByRole("button", { name: "Ajouter une portion : Lasagnes" });
    await userEvent.click(more);
    await userEvent.click(more);
  },
});

/** An order being changed: its two lines of lasagne with their fillings, and its remark. */
export const Changing = meta.story({
  args: {
    held: { lines: order.detail.lines, observation: order.observation },
    submitText: updateSubmit,
  },
});
