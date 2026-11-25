import { expect, it } from "vitest";

import type { Service } from "@/features/services/services-query";
import { nextService } from "@/features/staff/next-service";
import { aristideService, menuService } from "@/test/services";

const cancelled = (service: Service): Service => ({ ...service, status: "cancelled" });

it.each<[string, Service[], Service | undefined]>([
  ["nothing without services", [], undefined],
  [
    "the first service",
    [menuService(3, "2026-10-05"), aristideService()],
    menuService(3, "2026-10-05"),
  ],
  [
    "the first one not cancelled",
    [cancelled(menuService(3, "2026-10-05")), aristideService()],
    aristideService(),
  ],
  ["nothing when every one is cancelled", [cancelled(aristideService())], undefined],
])("%s", (_, services, expected) => {
  expect(nextService(services)).toStrictEqual(expected);
});
