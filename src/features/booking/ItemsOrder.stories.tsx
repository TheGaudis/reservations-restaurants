import type { BookingBlockState } from "@/features/booking/booking-state";
import { ItemsOrder } from "@/features/booking/ItemsOrder";
import { itemsService } from "@/test/services";

import preview from "../../../.storybook/preview";

// One story per state of a takeaway day that draws something under its list, when the list is not the order form
// (`DayOrderForm.stories.tsx`).

const signIn: BookingBlockState = "signIn";

const meta = preview.meta({
  component: ItemsOrder,
  args: { service: itemsService(), state: signIn },
  globals: { accent: "r2" },
});

/** `signIn`: a visitor. */
export const SignIn = meta.story();

/** `full`: every item sold out. */
export const SoldOut = meta.story({ args: { state: "full" } });

/** `closed`: past its closing time, without an order. */
export const Closed = meta.story({ args: { state: "closed" } });

/** `cancelled` by the staff. */
export const Cancelled = meta.story({ args: { state: "cancelled" } });
