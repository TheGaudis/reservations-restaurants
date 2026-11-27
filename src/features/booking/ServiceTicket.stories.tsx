import type { ComponentProps } from "react";

import { EditForm } from "@/features/booking/MenuBooking";
import type { Ticket } from "@/features/booking/service-view";
import { ServiceTicket } from "@/features/booking/ServiceTicket";
import type { ItemsService, MenuService } from "@/features/services/services-query";
import { myBooking, myOrder } from "@/test/bookings";
import { TEST_NOW } from "@/test/clock";
import { itemsService, menuService } from "@/test/services";
import { Button } from "@/ui/button/Button";

import preview from "../../../.storybook/preview";

// The ticket of a booking or an order above its service page, one story per state, folded and unfolded. Its
// buttons do nothing: the stories show states.

const menu = menuService(5);
const takeaway = itemsService();
const closedMenu: MenuService = { ...menu, closesAt: TEST_NOW - 1 };
const cancelledMenu: MenuService = { ...menu, status: "cancelled" };
const cancelledDay: ItemsService = { ...takeaway, status: "cancelled" };
const booking = myBooking(menu, { guests: { students: 1, staff: 0, externals: 0 } });
const noop = () => undefined;
const booked: Ticket = { kind: "booked", booking };

const args: ComponentProps<typeof ServiceTicket> = {
  ticket: booked,
  open: false,
  onToggle: noop,
  focus: false,
  id: "ticket",
  beforeCutoff: true,
  pastDay: false,
  change: <Button>Modifier ma réservation</Button>,
  cancelling: false,
  onCancel: noop,
};

const meta = preview.meta({
  component: ServiceTicket,
  args,
  globals: { accent: "r1" },
});

/** A booking on a later visit: one line, which unfolds. */
export const Folded = meta.story();

/** The booking unfolded: its lines, until when it changes, the change, cancelling apart at its foot. */
export const Unfolded = meta.story({ args: { open: true } });

/** A booking with guests and a remark, unfolded. */
export const UnfoldedWithGuests = meta.story({
  args: {
    open: true,
    ticket: { kind: "booked", booking: myBooking(menu, { observation: "Une allergie aux noix" }) },
  },
});

/** The booking being changed: the form in place of its lines, the line no longer folds. */
export const Changing = meta.story({
  args: {
    open: true,
    onToggle: undefined,
    body: (
      <EditForm
        service={menu}
        booking={booking}
        onSave={() => Promise.resolve(null)}
        dismiss={<Button variant="ghost">Ne rien changer</Button>}
      />
    ),
  },
});

/** Past its cutoff: no change online, whom to tell. Open on its own. */
export const PastCutoff = meta.story({
  args: {
    open: true,
    beforeCutoff: false,
    ticket: { kind: "fixed", booking: myBooking(closedMenu) },
  },
});

/** The service cancelled by the staff under the booking. Open on its own. */
export const ServiceCancelled = meta.story({
  args: {
    open: true,
    ticket: {
      kind: "serviceCancelled",
      booking: myBooking(cancelledMenu, { status: "cancelled" }),
    },
  },
});

/** Just cancelled by the account, while the page stays open. */
export const Cancelled = meta.story({
  args: {
    open: true,
    ticket: { kind: "cancelled", booking: myBooking(menu, { status: "cancelled" }) },
  },
});

/** An order, folded. */
export const OrderFolded = meta.story({
  args: {
    ticket: { kind: "booked", booking: myOrder(takeaway) },
    change: <Button>Modifier ma commande</Button>,
  },
  globals: { accent: "r2" },
});

/** An order unfolded, with its remark. */
export const OrderUnfolded = meta.story({
  args: {
    open: true,
    ticket: { kind: "booked", booking: myOrder(takeaway, { observation: "Sans couverts" }) },
    change: <Button>Modifier ma commande</Button>,
  },
  globals: { accent: "r2" },
});

/** An order being changed in the list below: one line of what is saved, which does not unfold. */
export const OrderChanging = meta.story({
  args: { onToggle: undefined, ticket: { kind: "booked", booking: myOrder(takeaway) } },
  globals: { accent: "r2" },
});

/** A takeaway day cancelled by the staff under the order. */
export const OrderServiceCancelled = meta.story({
  args: {
    open: true,
    ticket: { kind: "serviceCancelled", booking: myOrder(cancelledDay, { status: "cancelled" }) },
  },
  globals: { accent: "r2" },
});
