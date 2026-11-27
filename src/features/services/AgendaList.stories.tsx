import { byDate } from "@/features/services/agenda";
import { AgendaList } from "@/features/services/AgendaList";
import { agendaEntry } from "@/test/agenda";
import { TODAY } from "@/test/clock";
import { RESTAURANTS } from "@/test/restaurants";
import { aristideService, itemsService, menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

/** Three services to book this week, then two in December and one in January. */
const dates = byDate(
  [
    agendaEntry(menuService(22), "book"),
    agendaEntry(aristideService(), "book"),
    agendaEntry(itemsService(), "order"),
    agendaEntry(menuService(3, "2026-12-01"), "book"),
    agendaEntry(menuService(3, "2026-12-08"), "book"),
    agendaEntry(menuService(3, "2027-01-05"), "book"),
  ],
  RESTAURANTS.map((restaurant) => restaurant.slug),
);

const meta = preview.meta({
  component: AgendaList,
  args: { dates, lanes: RESTAURANTS, today: TODAY, tier: null, unfolded: [] },
});

/** The coming weeks in full, each later month one line. */
export const LaterMonthsFolded = meta.story();

/** December unfolded into the same rows. */
export const MonthUnfolded = meta.story({ args: { unfolded: ["2026-12"] } });
