import { ItemsPrintSheets } from "@/features/staff/ItemsPrintSheets";
import { TEST_NOW } from "@/test/clock";
import { itemsService } from "@/test/services";
import { itemsStaffService, staffItem } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: ItemsPrintSheets,
  args: {
    restaurantName: "Aristide",
    service: itemsStaffService(itemsService()),
    printedAt: TEST_NOW,
  },
  globals: { accent: "r2" },
});

/** The orders to hand out by name, then the portions per item and per choice and the remarks. */
export const Sheets = meta.story();

/** Nothing ordered yet. */
export const NoOrder = meta.story({
  args: { service: itemsStaffService(itemsService(), [staffItem("Lasagnes")], []) },
});
