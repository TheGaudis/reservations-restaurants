import type { CapacityClass } from "@/domain/capacity";
import type { IsoDate } from "@/domain/paris";
import { CalendarDemo } from "@/test/calendar-demo";
import { TODAY } from "@/test/clock";

import preview from "../../../.storybook/preview";

// A column calendar: `CalendarHeader` (‹ period ›, « Semaine | Mois », « Aujourd'hui ») above
// `CalendarGrid`, wired by `src/test/calendar-demo.tsx`. Service days around Monday 5 October 2026.
const STATUSES: Readonly<Record<IsoDate, CapacityClass>> = {
  "2026-10-01": "available",
  "2026-10-05": "available",
  "2026-10-06": "almostFull",
  "2026-10-09": "full",
  "2026-10-13": "available",
};

const meta = preview.meta({
  component: CalendarDemo,
  args: {
    accent: "r1" as const,
    today: TODAY,
    statuses: STATUSES,
  },
  globals: { accent: "r1" },
});

/** Week view: today selected, dots of the service days. */
export const Week = meta.story();

/** Month view: 42 squares, the days of September and November dimmed. */
export const Month = meta.story({
  args: { view: "mois" as const },
});

/**
 * The selected day is outside the week shown (after ›): no selected cell, Tab stop on the Monday.
 */
export const SelectedDayOutsidePeriod = meta.story({
  args: { selected: "2026-10-07", anchor: "2026-10-19" },
});

/** A day of the next month selected in the month view, which stays on October. */
export const SelectedDayOfNextMonth = meta.story({
  args: { view: "mois" as const, selected: "2026-11-01", anchor: "2026-10-01" },
});

/** The week before today: every day past, faded. */
export const PastDays = meta.story({
  args: { anchor: "2026-09-28" },
});

/** R2 after 10:00: today's orders are closed, magenta accent. */
export const OrdersClosed = meta.story({
  args: { accent: "r2" as const, closedDays: [TODAY] },
  globals: { accent: "r2" as const },
});
