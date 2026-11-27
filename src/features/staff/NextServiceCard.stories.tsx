import { NextServiceCard } from "@/features/staff/NextServiceCard";
import { itemsService, menuService } from "@/test/services";
import { staffDay } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: NextServiceCard,
  args: {
    day: staffDay(menuService(22, "2026-10-06")),
    restaurantName: "Restaurant Pédagogique",
  },
});

/** The next published day, nearly full. */
export const NextService = meta.story();

/** The next day the account follows. */
export const Followed = meta.story({
  args: { day: staffDay(menuService(8, "2026-10-06"), { following: true }) },
});

/** A takeaway day: its number of items in place of the seats. */
export const Takeaway = meta.story({
  args: { day: staffDay(itemsService("2026-10-06")), restaurantName: "Aristide" },
});
