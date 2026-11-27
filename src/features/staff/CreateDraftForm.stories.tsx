import { CreateDraftForm } from "@/features/staff/CreateDraftForm";
import { TODAY } from "@/test/clock";
import { RESTAURANTS } from "@/test/restaurants";

import preview from "../../../.storybook/preview";

/** Days Aristide already has: a draft, a published day, a cancelled one. */
const ARISTIDE_DAYS = new Set(["2026-10-06", "2026-10-13", "2026-10-15"]);

const meta = preview.meta({
  component: CreateDraftForm,
  args: {
    restaurants: RESTAURANTS,
    initialRestaurant: null,
    today: TODAY,
    initialDates: [],
    isOpen: (restaurant, iso) => restaurant === "aristide" && ARISTIDE_DAYS.has(iso),
    onSubmit: () => Promise.resolve(null),
  },
});

/** Nothing chosen yet. */
export const Empty = meta.story();

/** Aristide chosen from the link of a day: it also offers a takeaway day, and the days it has are taken. */
export const Aristide = meta.story({
  args: { initialRestaurant: "aristide", initialDates: ["2026-10-08"] },
  globals: { accent: "r2" },
});

/** Several days chosen for a week of takeaway: the list under the calendar, and the button counts them. */
export const SeveralDays = meta.story({
  args: {
    initialRestaurant: "aristide",
    initialDates: ["2026-10-07", "2026-10-08", "2026-10-09", "2026-10-12"],
  },
  globals: { accent: "r2" },
});
