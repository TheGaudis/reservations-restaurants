import { PlanningList } from "@/features/staff/PlanningList";
import { RESTAURANTS } from "@/test/restaurants";
import { planningDays } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: PlanningList,
  args: {
    days: planningDays(),
    restaurants: RESTAURANTS,
    filters: {},
    today: "2026-10-05",
    range: { from: "2026-09-28", to: "2026-10-25" },
    unfolded: true,
  },
});

/**
 * Four weeks from the week before: a past week faded, this week marked, both restaurants on Tuesday 6 one under the
 * other, « + Restaurant Pédagogique » under Aristide alone on Wednesday 7, a coming weekday with nothing planned
 * offering both restaurants, a past one saying « Rien de prévu », and a week with nothing planned as one row.
 */
export const Weeks = meta.story();

/** Opened on Wednesday without `from`: Monday and Tuesday folded into one line above today. */
export const PastDaysFolded = meta.story({
  args: { today: "2026-10-07", range: { from: "2026-10-05", to: "2026-10-25" }, unfolded: false },
});

/** « Mes jours »: the dates of followed days alone, a week without any said in words. */
export const MineOnly = meta.story({ args: { filters: { days: "mine" } } });

/** One restaurant: its days, every weekday it does not open, and its empty weeks as one row. */
export const OneRestaurant = meta.story({ args: { filters: { at: "aristide" } } });
