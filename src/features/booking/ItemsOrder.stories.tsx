import { ItemsOrder } from "@/features/booking/ItemsOrder";
import type { ItemsService } from "@/features/services/services-query";
import { account } from "@/test/accounts";
import { myOrder } from "@/test/bookings";
import { TEST_NOW, TODAY } from "@/test/clock";
import { itemsService } from "@/test/services";

import preview from "../../../.storybook/preview";

// One story per state of the order block of a takeaway day. Mutations are refused: the stories show states.

const service = itemsService();
/** The same day, past its closing time. */
const closed: ItemsService = { ...service, closesAt: TEST_NOW - 1 };

const meta = preview.meta({
  component: ItemsOrder,
  args: {
    service,
    me: account("user"),
    order: undefined,
    cancelledWith: false,
    today: TODAY,
    now: TEST_NOW,
  },
  globals: { accent: "r2" },
});

/** `signIn`: a visitor. */
export const SignIn = meta.story({ args: { me: null } });

/** `book`: « Commander », to the order page. */
export const Order = meta.story();

/** `booked`: the order, its lines and choices, the amount, « Modifier ma commande » and cancel. */
export const Ordered = meta.story({
  args: { order: myOrder(service, { observation: "Sans gluten" }) },
});

/** `booked`, past the closing time for a `user`: it can no longer change online. */
export const OrderedAfterCutoff = meta.story({ args: { service: closed, order: myOrder(closed) } });

/** `full`: every item sold out. */
export const SoldOut = meta.story({
  args: {
    service: itemsService(
      "2026-10-08",
      service.detail.items.map((item) => ({ ...item, left: 0 })),
    ),
  },
});

/** `closed`: past its closing time, without an order. */
export const Closed = meta.story({ args: { service: closed } });

/** `cancelled` by the staff while the account held an order on it. */
export const CancelledWithOrder = meta.story({
  args: { service: { ...service, status: "cancelled" }, cancelledWith: true },
});
