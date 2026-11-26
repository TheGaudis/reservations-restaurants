import { expect, it } from "vitest";

import { nextService } from "@/features/staff/next-service";
import type { StaffListDay } from "@/features/staff/staff-service-query";
import { aristideService, menuService } from "@/test/services";
import { staffDay } from "@/test/staff-services";

const first = staffDay(menuService(3, "2026-10-05"));
const second = staffDay(aristideService());

const withStatus = (day: StaffListDay, status: StaffListDay["status"]): StaffListDay => ({
  ...day,
  status,
});

it.each<[string, StaffListDay[], StaffListDay | undefined]>([
  ["nothing without days", [], undefined],
  ["the first day", [first, second], first],
  ["the first one not cancelled", [withStatus(first, "cancelled"), second], second],
  ["the first one published, past the drafts", [withStatus(first, "draft"), second], second],
  [
    "nothing when every one is cancelled or a draft",
    [withStatus(first, "draft"), withStatus(second, "cancelled")],
    undefined,
  ],
])("%s", (_, days, expected) => {
  expect(nextService(days)).toStrictEqual(expected);
});
