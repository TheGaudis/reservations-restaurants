import { byDate } from "@/features/services/agenda";
import { AgendaWeeks } from "@/features/services/AgendaWeeks";
import { agendaEntry } from "@/test/agenda";
import { TEST_NOW, TODAY } from "@/test/clock";
import { RESTAURANTS } from "@/test/restaurants";
import { aristideService, itemsService, menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

const SLUGS = RESTAURANTS.map((restaurant) => restaurant.slug);

/** Today's service closed this morning, tomorrow's to book, both restaurants on Thursday, a week after. */
const dates = byDate(
  [
    agendaEntry({ ...menuService(3, TODAY), closesAt: TEST_NOW - 1 }, "closed"),
    agendaEntry(menuService(22), "book"),
    agendaEntry(aristideService(), "book"),
    agendaEntry(itemsService(), "order"),
    agendaEntry(menuService(3, "2026-10-08"), "book"),
    agendaEntry(menuService(30, "2026-10-13"), "full"),
    agendaEntry(menuService(3, "2026-10-20"), "book"),
  ],
  SLUGS,
);

const meta = preview.meta({
  component: AgendaWeeks,
  args: { dates, lanes: RESTAURANTS, today: TODAY, tier: null },
});

/** Both restaurants: on a wide screen, each keeps its column. */
export const BothRestaurants = meta.story();

/** Filtered on one restaurant: one column. */
export const OneRestaurant = meta.story({
  args: {
    dates: dates
      .map((date) => ({
        date: date.date,
        entries: date.entries.filter((entry) => entry.service.restaurant === "pedagogique"),
      }))
      .filter((date) => date.entries.length > 0),
    lanes: RESTAURANTS.filter((restaurant) => restaurant.slug === "pedagogique"),
  },
});
