import { DayFollowers } from "@/features/staff/DayFollowers";
import { ItemsStaffDay } from "@/features/staff/ItemsStaffDay";
import { TEST_NOW, TODAY } from "@/test/clock";
import { RESTAURANTS } from "@/test/restaurants";
import { itemsService } from "@/test/services";
import {
  itemsDraft,
  itemsStaffService,
  staffItem,
  followedBy,
  STAFF_ACCOUNTS,
  STAFF_ME,
} from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const [aristide] = RESTAURANTS;
if (aristide === undefined) throw new Error("missing restaurant");

const meta = preview.meta({
  component: ItemsStaffDay,
  args: {
    restaurant: aristide,
    service: itemsStaffService(itemsService()),
    today: TODAY,
    now: TEST_NOW,
    followers: (
      <DayFollowers
        service={followedBy(
          itemsStaffService(itemsService()),
          ["florian.durand@lycee.example"],
          "Florian Durand",
        )}
        me={STAFF_ME}
        accounts={STAFF_ACCOUNTS}
      />
    ),
  },
  globals: { accent: "r2" },
});

/** A takeaway day with its items: portions ordered out of the stock, one sold out, options under the name. */
export const WithItems = meta.story();

/** On its day, after the cutoff: online ordering closed, said under the title. */
export const OrderingClosed = meta.story({
  args: { today: "2026-10-08", now: Date.parse("2026-10-08T09:00:00.000Z") },
});

/** A past day: no line about online orders, and no way to cancel it. */
export const Past = meta.story({
  args: { today: "2026-10-12", now: Date.parse("2026-10-12T07:30:00.000Z") },
});

/** A day just opened: no item yet, the way to add the first one. */
export const NoItem = meta.story({ args: { service: itemsStaffService(itemsService(), [], []) } });

/** A draft without items: what it lacks, « Publier » held back, and no order list. */
export const Draft = meta.story({ args: { service: itemsDraft() } });

/** A draft with an item: ready to publish. */
export const DraftReady = meta.story({
  args: { service: itemsDraft([staffItem("Lasagnes", { stock: 10 })]) },
});
