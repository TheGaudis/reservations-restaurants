import { ItemsStaffDay } from "@/features/staff/ItemsStaffDay";
import { TODAY } from "@/test/clock";
import { RESTAURANTS } from "@/test/restaurants";
import { itemsService } from "@/test/services";
import { itemsStaffService } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const [aristide] = RESTAURANTS;
if (aristide === undefined) throw new Error("missing restaurant");

const meta = preview.meta({
  component: ItemsStaffDay,
  args: {
    restaurant: aristide,
    service: itemsStaffService(itemsService()),
    kicker: "Aristide",
    today: TODAY,
  },
  globals: { accent: "r2" },
});

/** A takeaway day with its items: portions ordered out of the stock, one sold out, options under the name. */
export const WithItems = meta.story();

/** A day just opened: no item yet, the way to add the first one. */
export const NoItem = meta.story({ args: { service: itemsStaffService(itemsService(), [], []) } });
