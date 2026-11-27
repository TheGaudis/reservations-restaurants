import type { Facts } from "@/features/booking/service-view";
import { ItemsDetails } from "@/features/services/ItemsDetails";
import { itemsService } from "@/test/services";

import preview from "../../../.storybook/preview";

const facts: Facts = { seats: true, prices: "all", cutoff: "until" };

const meta = preview.meta({
  component: ItemsDetails,
  args: { service: itemsService(), facts },
  globals: { accent: "r2" },
});

/** The items of a takeaway day, their options, the portions left (few, none, plenty) and the cutoff. */
export const WithItems = meta.story();

/** A day opened without any item yet. */
export const NoItem = meta.story({ args: { service: itemsService("2026-10-08", []) } });
