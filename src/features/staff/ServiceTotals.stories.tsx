import { ServiceTotals } from "@/features/staff/ServiceTotals";
import { menuService } from "@/test/services";
import { staffService } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: ServiceTotals,
  args: { capacity: 30, totals: staffService(menuService()).totals },
});

/** Some seats booked, observations to read: their count is stressed. */
export const Booked = meta.story();

/** Nothing booked yet. */
export const Empty = meta.story({ args: { totals: staffService(menuService(), []).totals } });
