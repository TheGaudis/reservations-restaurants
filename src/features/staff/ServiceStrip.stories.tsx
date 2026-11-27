import { stripDates, type PlanningView } from "@/features/staff/browse";
import { ServiceStrip } from "@/features/staff/ServiceStrip";
import { RESTAURANTS } from "@/test/restaurants";
import { menuService } from "@/test/services";
import { planningDays } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const LIST: PlanningView = "list";

const ORDER = RESTAURANTS.map((restaurant) => restaurant.slug);
const days = planningDays();
const shown = menuService(22, "2026-10-06").id;

const meta = preview.meta({
  component: ServiceStrip,
  args: {
    dates: stripDates(days, {}, shown, ORDER),
    restaurants: RESTAURANTS,
    date: "2026-10-06",
    current: shown,
    today: "2026-10-05",
    view: LIST,
  },
});

/**
 * Four weeks around Tuesday 6 October, the Restaurant Pédagogique shown: both restaurants open that date, written once
 * in one card; a past day faded, today cancelled, a draft dashed, a mark at each new week.
 */
export const Days = meta.story();

/** A date with one restaurant shown: a card of its own. */
export const OneRestaurantShown = meta.story({
  args: { date: "2026-10-07", current: days[4]?.id },
});

/** Only a draft in the four weeks: what the strip shows after its link to the planning. */
export const DraftOnly = meta.story({
  args: {
    dates: stripDates(
      days.filter((day) => day.status === "draft"),
      {},
      undefined,
      ORDER,
    ),
    current: undefined,
  },
});

/** Nothing in the four weeks: the link to the planning alone. */
export const Empty = meta.story({ args: { dates: [], current: undefined } });
