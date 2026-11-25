import type { Service } from "@/features/services/services-query";
import { StaffDay } from "@/features/staff/StaffDay";
import { RESTAURANTS } from "@/test/restaurants";
import { menuService } from "@/test/services";
import { staffService } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const [, pedagogique] = RESTAURANTS;
if (pedagogique === undefined) throw new Error("missing restaurant");

const cancelled: Service = { ...menuService(), status: "cancelled" };

const meta = preview.meta({
  component: StaffDay,
  args: {
    restaurant: pedagogique,
    service: staffService(menuService()),
    kicker: "Prochain service · Restaurant Pédagogique",
  },
});

/** A service with its bookings: totals, the list, then what it serves. */
export const WithBookings = meta.story();

/** A cancelled service. */
export const Cancelled = meta.story({ args: { service: staffService(cancelled, []) } });
