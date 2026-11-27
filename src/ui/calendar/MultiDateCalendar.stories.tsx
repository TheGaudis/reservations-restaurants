import { TODAY } from "@/test/clock";
import { MultiDateCalendar } from "@/ui/calendar/MultiDateCalendar";

import preview from "../../../.storybook/preview";

// Days the restaurant already has.
const TAKEN = new Set(["2026-10-06", "2026-10-13", "2026-10-20"]);

const meta = preview.meta({
  component: MultiDateCalendar,
  args: {
    value: [],
    today: TODAY,
    isTaken: (iso) => TAKEN.has(iso),
    labelledBy: "",
    onToggle: () => undefined,
  },
});

/** Nothing chosen: the month of today, its past days faded, the taken days struck, weekends quieter. */
export const NothingChosen = meta.story();

/** Several days chosen, the calendar on the month of the first one. */
export const SeveralChosen = meta.story({
  args: { value: ["2026-10-07", "2026-10-08", "2026-10-14", "2026-10-15"] },
});
