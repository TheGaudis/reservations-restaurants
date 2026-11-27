import { AgendaRow } from "@/features/services/AgendaRow";
import { agendaEntry } from "@/test/agenda";
import { myBooking, myOrder } from "@/test/bookings";
import { TODAY } from "@/test/clock";
import { aristideService, itemsService, menuService, publicItem } from "@/test/services";

import preview from "../../../.storybook/preview";

const takeaway = itemsService();

const meta = preview.meta({
  component: AgendaRow,
  args: { entry: agendaEntry(aristideService(), "book"), tier: null, today: TODAY },
});

/** A menu day for a visitor: the three prices, the seats left, and the cutoff without the date the heading says. */
export const MenuForAVisitor = meta.story();

/** The same for a student: the price of the tier alone. */
export const MenuForAStudent = meta.story({ args: { tier: "student" } });

/** Fewer than half the seats left: the count is stressed. */
export const FewSeatsLeft = meta.story({
  args: { entry: agendaEntry(menuService(22), "book"), tier: "student" },
});

/** A takeaway day: one line per item, its price, and its stock when low or out. */
export const Takeaway = meta.story({ args: { entry: agendaEntry(takeaway, "order") } });

/** A takeaway day of seven items: four listed, the rest counted. */
export const ManyItems = meta.story({
  args: {
    entry: agendaEntry(
      itemsService(
        "2026-10-08",
        [
          "Lasagnes",
          "Bowl végétarien",
          "Quiche lorraine",
          "Salade niçoise",
          "Cookie",
          "Muffin",
          "Tarte aux pommes",
        ].map((name) => publicItem(name)),
      ),
      "order",
    ),
  },
});

/** The account's booking, marked in place. */
export const Booked = meta.story({
  args: {
    entry: agendaEntry(menuService(3), "booked", myBooking(menuService(3))),
    tier: "student",
  },
});

/** The account's order, marked in place. */
export const Ordered = meta.story({
  args: { entry: agendaEntry(takeaway, "ordered", myOrder(takeaway)), tier: "student" },
});

/** Full: one quiet line. */
export const Full = meta.story({ args: { entry: agendaEntry(menuService(30), "full") } });

/** A takeaway day past its cutoff: one quiet line. */
export const OrdersClosed = meta.story({ args: { entry: agendaEntry(takeaway, "closed") } });
