import { MonthCalendar } from "@/features/staff/MonthCalendar";
import { RESTAURANTS } from "@/test/restaurants";
import { planningDays } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: MonthCalendar,
  args: {
    days: planningDays(),
    restaurants: RESTAURANTS,
    filters: {},
    today: "2026-10-05",
    on: "2026-10-06",
  },
});

/**
 * October 2026, Tuesday 6 picked: two marks in its cell, in the order of the restaurants, and both restaurants in
 * the week beside the grid; a draft dashed, today's cancelled day hatched, the followed day ringed.
 */
export const Month = meta.story();

/** A date without a service picked: its row in the week offers « + » each restaurant. */
export const EmptyDatePicked = meta.story({ args: { on: "2026-10-08" } });

/** A month further on: the dates of September and November around it have no cell. */
export const LaterMonth = meta.story({ args: { on: "2026-11-02" } });
