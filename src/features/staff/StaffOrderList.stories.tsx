import { StaffOrderList } from "@/features/staff/StaffOrderList";
import { SAMPLE_ORDERS } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: StaffOrderList,
  args: {
    orders: SAMPLE_ORDERS,
    actions: {
      restaurant: "aristide",
      date: "2026-10-08",
      onCancel: () => undefined,
      cancelling: null,
    },
  },
  globals: { accent: "r2" },
});

/** The active orders with their lines, remark and amount, each to change or cancel; the cancelled one folded. */
export const Orders = meta.story();

/** A cancelled day: the orders without actions. */
export const CancelledDay = meta.story({ args: { actions: null } });

/** No order yet. */
export const Empty = meta.story({ args: { orders: [] } });
