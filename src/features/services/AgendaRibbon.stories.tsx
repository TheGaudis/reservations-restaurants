import { byDate, foldAgenda } from "@/features/services/agenda";
import { AgendaRibbon } from "@/features/services/AgendaRibbon";
import { agendaEntry } from "@/test/agenda";
import { myBooking } from "@/test/bookings";
import { TEST_NOW, TODAY } from "@/test/clock";
import { RESTAURANTS } from "@/test/restaurants";
import { aristideService, itemsService, menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

const slugs = RESTAURANTS.map((restaurant) => restaurant.slug);
const booked = aristideService();

/**
 * Today closed this morning, a full day, a date of both restaurants, then December and January: the ribbon is
 * wider than a phone. The account booked on Wednesday.
 */
const dates = byDate(
  [
    agendaEntry({ ...menuService(3, TODAY), closesAt: TEST_NOW }, "closed"),
    agendaEntry(menuService(30), "full"),
    agendaEntry(booked, "booked", myBooking(booked)),
    agendaEntry(itemsService(), "order"),
    agendaEntry(menuService(3, "2026-10-08"), "book"),
    ...["2026-12-01", "2026-12-03", "2026-12-08", "2026-12-10", "2027-01-05", "2027-01-07"].map(
      (date) => agendaEntry(menuService(3, date), "book"),
    ),
  ],
  slugs,
);

const meta = preview.meta({
  component: AgendaRibbon,
  args: { dates, later: foldAgenda(dates).later, today: TODAY },
});

/** The open dates in one line: faint marks where nothing can be booked, a check where the account booked. */
export const Default = meta.story();
