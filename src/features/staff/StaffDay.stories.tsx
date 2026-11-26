import type { MenuService } from "@/features/services/services-query";
import { StaffDay } from "@/features/staff/StaffDay";
import { TODAY } from "@/test/clock";
import { RESTAURANTS } from "@/test/restaurants";
import { menuService } from "@/test/services";
import { staffService } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const [, pedagogique] = RESTAURANTS;
if (pedagogique === undefined) throw new Error("missing restaurant");

const cancelled: MenuService = { ...menuService(), status: "cancelled" };

const meta = preview.meta({
  component: StaffDay,
  args: {
    restaurant: pedagogique,
    service: staffService(menuService()),
    kicker: "Prochain service · Restaurant Pédagogique",
    today: TODAY,
  },
});

/** A service with its bookings: totals, the list, then what it serves. */
export const WithBookings = meta.story();

/** A cancelled service. */
export const Cancelled = meta.story({ args: { service: staffService(cancelled, []) } });
