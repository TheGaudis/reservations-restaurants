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
    range: { from: "2026-09-28", to: "2026-10-18" },
  },
});

/**
 * Three weeks: a past week faded, this week marked, both restaurants on Tuesday 6 one under the other, weekdays with
 * nothing planned as quiet rows offering « Créer ».
 */
export const Weeks = meta.story();

/** « Mes jours »: the dates of followed days alone, a week without any said in words. */
export const MineOnly = meta.story({ args: { filters: { days: "mine" } } });

/** One restaurant: its days, and every weekday it does not open. */
export const OneRestaurant = meta.story({ args: { filters: { at: "aristide" } } });
