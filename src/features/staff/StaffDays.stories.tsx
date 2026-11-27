import type { PlanningView } from "@/features/staff/browse";
import { StaffDays } from "@/features/staff/StaffDays";
import { RESTAURANTS } from "@/test/restaurants";
import { menuService } from "@/test/services";
import { planningDays } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const LIST: PlanningView = "list";

const days = planningDays();

const meta = preview.meta({
  component: StaffDays,
  args: {
    days,
    restaurants: RESTAURANTS,
    filters: {},
    date: "2026-10-06",
    current: menuService(22, "2026-10-06").id,
    today: "2026-10-05",
    view: LIST,
  },
});

/** No filter: every day, the followed one marked. */
export const AllDays = meta.story();

/** « Mes jours »: the followed day alone. */
export const MineOnly = meta.story({ args: { filters: { days: "mine" } } });

/** Aristide only, on a page of the Restaurant Pédagogique: the day shown stays in the strip. */
export const OtherRestaurant = meta.story({ args: { filters: { at: "aristide" } } });

/** « Mes jours » when the account follows nothing around a date without a service: said in words, with a way back. */
export const NoneFollowed = meta.story({
  args: {
    days: days.map((day) => ({ ...day, following: false })),
    filters: { days: "mine" },
    date: "2026-10-08",
    current: undefined,
  },
});
