import type { Service } from "@/features/services/services-query";
import { ServiceStrip } from "@/features/staff/ServiceStrip";
import { RESTAURANTS } from "@/test/restaurants";
import { aristideService, menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

const cancelled: Service = { ...menuService(3, "2026-10-05"), status: "cancelled" };
const services = [
  cancelled,
  menuService(22, "2026-10-06"),
  aristideService(),
  menuService(30, "2026-10-08"),
];

const meta = preview.meta({
  component: ServiceStrip,
  args: { services, restaurants: RESTAURANTS, current: menuService(22, "2026-10-06").id },
});

/** Days of both restaurants, the one shown marked; a cancelled day says so. */
export const Days = meta.story();
