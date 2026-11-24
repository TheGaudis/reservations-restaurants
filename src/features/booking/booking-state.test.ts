import { describe, expect, it } from "vitest";

import {
  bookingPageState,
  bookingStatus,
  isChangeable,
  splitBookings,
} from "@/features/booking/booking-state";
import type { Service } from "@/features/services/services-query";
import { myBooking } from "@/test/bookings";
import { TEST_NOW, TODAY } from "@/test/clock";
import { itemsService, menuService } from "@/test/services";

const cancelled = (service: Service): Service => ({ ...service, status: "cancelled" });

describe("bookingPageState", () => {
  const menu = menuService(3); // Tuesday 6 October 2026, closes at 10:00 in Paris
  const full = menuService(30);
  const before = { today: TODAY, now: TEST_NOW };
  const atClosing = { today: "2026-10-06", now: menu.closesAt };
  const dayAfter = { today: "2026-10-07", now: menu.closesAt + 24 * 3600 * 1000 };
  const user = { role: "user", named: true, booked: false } as const;

  it.each([
    ["a user on an open service", { service: menu, ...user, ...before }, "new"],
    ["a user who already booked", { service: menu, ...user, booked: true, ...before }, "edit"],
    [
      "a user without a name",
      { service: menu, ...user, named: false, ...before },
      "profileIncomplete",
    ],
    [
      "a user without a name who already booked",
      { service: menu, ...user, named: false, booked: true, ...before },
      "edit",
    ],
    ["a full service", { service: full, ...user, ...before }, "full"],
    ["a full service, without a name", { service: full, ...user, named: false, ...before }, "full"],
    [
      "a full service the user booked on",
      { service: full, ...user, booked: true, ...before },
      "edit",
    ],
    ["a user at the closing time", { service: menu, ...user, ...atClosing }, "closed"],
    [
      "a user who booked, at the closing time",
      { service: menu, ...user, booked: true, ...atClosing },
      "closed",
    ],
    ["staff at the closing time", { service: menu, ...user, role: "staff", ...atClosing }, "new"],
    [
      "admin who booked, at the closing time",
      { service: menu, ...user, role: "admin", booked: true, ...atClosing },
      "edit",
    ],
    [
      "staff on a full service after closing",
      { service: full, ...user, role: "staff", ...atClosing },
      "full",
    ],
    ["a user the day after", { service: menu, ...user, ...dayAfter }, "past"],
    ["staff the day after", { service: menu, ...user, role: "staff", ...dayAfter }, "past"],
    [
      "a cancelled service",
      { service: cancelled(menu), ...user, booked: true, ...before },
      "cancelled",
    ],
    [
      "a cancelled service, for staff",
      { service: cancelled(menu), ...user, role: "staff", ...before },
      "cancelled",
    ],
    ["a takeaway service", { service: itemsService(), ...user, ...before }, "items"],
    [
      "a cancelled takeaway service",
      { service: cancelled(itemsService()), ...user, ...before },
      "cancelled",
    ],
    ["a day without service", { service: null, ...user, ...before }, "noService"],
  ] as const)("%s: %s", (_, input, expected) => {
    expect(bookingPageState(input)).toBe(expected);
  });
});

describe("the bookings of an account", () => {
  const tomorrow = myBooking(menuService(3, "2026-10-06"));
  const today = myBooking(menuService(3, TODAY));
  const nextWeek = myBooking(menuService(3, "2026-10-13"));
  const lastWeek = myBooking(menuService(3, "2026-09-29"));
  const given = myBooking(menuService(3, "2026-10-08"), { status: "cancelled" });
  const called = myBooking(cancelled(menuService(3, "2026-10-09")));

  it.each([
    [tomorrow, "confirmed"],
    [lastWeek, "confirmed"],
    [given, "cancelled"],
    [called, "serviceCancelled"],
    [myBooking(cancelled(menuService(3)), { status: "cancelled" }), "cancelled"],
  ])("the state of %o is %s", (booking, expected) => {
    expect(bookingStatus(booking)).toBe(expected);
  });

  it("lists the confirmed ones to come soonest first, then the others most recent first", () => {
    const { upcoming, others } = splitBookings(
      [nextWeek, called, given, tomorrow, today, lastWeek],
      TODAY,
    );
    expect(upcoming).toStrictEqual([today, tomorrow, nextWeek]);
    expect(others).toStrictEqual([called, given, lastWeek]);
  });

  it.each([
    ["an active booking before the closing time", tomorrow, "user", TODAY, TEST_NOW, true],
    ["at the closing time", tomorrow, "user", "2026-10-06", tomorrow.service.closesAt, false],
    [
      "at the closing time, for staff",
      tomorrow,
      "staff",
      "2026-10-06",
      tomorrow.service.closesAt,
      true,
    ],
    ["a cancelled booking", given, "user", TODAY, TEST_NOW, false],
    ["a booking on a cancelled service", called, "staff", TODAY, TEST_NOW, false],
    ["a booking of last week", lastWeek, "staff", TODAY, TEST_NOW, false],
  ] as const)("%s can change: %s", (_, booking, role, day, now, expected) => {
    expect(isChangeable(booking, role, day, now)).toBe(expected);
  });
});
