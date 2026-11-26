import { expect, it } from "vitest";

import { nextService } from "@/features/staff/next-service";
import type { StaffListDay } from "@/features/staff/staff-service-query";
import { aristideService, menuService } from "@/test/services";

const withStatus = (day: StaffListDay, status: StaffListDay["status"]): StaffListDay => ({
  ...day,
  status,
});

it.each<[string, StaffListDay[], StaffListDay | undefined]>([
  ["nothing without days", [], undefined],
  [
    "the first day",
    [menuService(3, "2026-10-05"), aristideService()],
    menuService(3, "2026-10-05"),
  ],
  [
    "the first one not cancelled",
    [withStatus(menuService(3, "2026-10-05"), "cancelled"), aristideService()],
    aristideService(),
  ],
  [
    "the first one published, past the drafts",
    [withStatus(menuService(3, "2026-10-05"), "draft"), aristideService()],
    aristideService(),
  ],
  [
    "nothing when every one is cancelled or a draft",
    [withStatus(menuService(3, "2026-10-05"), "draft"), withStatus(aristideService(), "cancelled")],
    undefined,
  ],
])("%s", (_, days, expected) => {
  expect(nextService(days)).toStrictEqual(expected);
});
