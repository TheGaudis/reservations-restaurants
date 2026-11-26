import { PrintSheets } from "@/features/staff/PrintSheets";
import { TEST_NOW } from "@/test/clock";
import { menuService } from "@/test/services";
import { staffService } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: PrintSheets,
  args: {
    restaurantName: "Restaurant Pédagogique",
    service: staffService(menuService()),
    printedAt: TEST_NOW,
  },
});

/** The dining room's list, then the kitchen's totals and observations, as previewed on screen. */
export const Sheets = meta.story();

/** Nobody booked yet. */
export const NoBooking = meta.story({ args: { service: staffService(menuService(0), []) } });
