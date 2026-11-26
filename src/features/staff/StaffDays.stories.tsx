import type { StaffListDay } from "@/features/staff/staff-service-query";
import { StaffDays } from "@/features/staff/StaffDays";
import { RESTAURANTS } from "@/test/restaurants";
import { aristideService, itemsService, menuService } from "@/test/services";
import { staffDay } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const draft: StaffListDay = {
  ...staffDay(itemsService("2026-10-09", []), { following: true }),
  status: "draft",
};
const days = [
  staffDay(menuService(22, "2026-10-06"), { following: true }),
  staffDay(aristideService()),
  staffDay(menuService(30, "2026-10-08")),
  draft,
];

const meta = preview.meta({
  component: StaffDays,
  args: { days, restaurants: RESTAURANTS, filters: {}, current: days[0]?.id },
});

/** No filter: every day, the followed ones marked. */
export const AllDays = meta.story();

/** « Mes jours »: the followed days alone, a draft among them. */
export const MineOnly = meta.story({ args: { filters: { days: "mine" } } });

/** One restaurant. */
export const OneRestaurant = meta.story({ args: { filters: { at: "aristide" } } });

/** « Mes jours » when the account follows nothing: said in words, with a way back to every day. */
export const NoneFollowed = meta.story({
  args: {
    days: days.map((day) => ({ ...day, following: false })),
    filters: { days: "mine" },
  },
});
