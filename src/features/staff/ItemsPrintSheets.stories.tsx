import { ItemsPrintSheets } from "@/features/staff/ItemsPrintSheets";
import { TEST_NOW } from "@/test/clock";
import { itemsService } from "@/test/services";
import { itemsStaffService, staffItem } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: ItemsPrintSheets,
  args: {
    restaurantName: "Aristide",
    accent: "r2" as const,
    service: itemsStaffService(itemsService()),
    printedAt: TEST_NOW,
  },
});

/** The orders to hand out by name and the day's items, then the portions per item and per choice and the remarks. */
export const Sheets = meta.story();

/** The pick-up sheet alone. */
export const PickUp = meta.story({ args: { only: "list" as const } });

/** The kitchen's sheet alone. */
export const Kitchen = meta.story({ args: { only: "kitchen" as const } });

/** Nothing ordered yet. */
export const NoOrder = meta.story({
  args: { service: itemsStaffService(itemsService(), [staffItem("Lasagnes")], []) },
});
