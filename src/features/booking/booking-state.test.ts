import { describe, expect, it } from "vitest";

import {
  bookingBlockState,
  bookingStatus,
  isChangeable,
  splitBookings,
} from "@/features/booking/booking-state";
import type { Service } from "@/features/services/services-query";
import { myBooking } from "@/test/bookings";
import { TEST_NOW, TODAY } from "@/test/clock";
import { menuService } from "@/test/services";

const cancelled = (service: Service): Service => ({ ...service, status: "cancelled" });

describe("bookingBlockState", () => {
  const menu = menuService(3); // Tuesday 6 October 2026, closes at 10:00 in Paris
  const full = menuService(30);
  const before = { today: TODAY, now: TEST_NOW };
  const atClosing = { today: "2026-10-06", now: menu.closesAt };
  const dayAfter = { today: "2026-10-07", now: menu.closesAt + 24 * 3600 * 1000 };
  const user = { role: "user", booked: false } as const;
  const visitor = { role: null, booked: false } as const;

  it.each([
    ["a visitor on an open service", { service: menu, ...visitor, ...before }, "signIn"],
    ["a visitor on a full service", { service: full, ...visitor, ...before }, "full"],
    ["a visitor at the closing time", { service: menu, ...visitor, ...atClosing }, "closed"],
    ["a user on an open service", { service: menu, ...user, ...before }, "book"],
    ["a user who already booked", { service: menu, ...user, booked: true, ...before }, "booked"],
    ["a full service", { service: full, ...user, ...before }, "full"],
    [
      "a full service the user booked on",
      { service: full, ...user, booked: true, ...before },
      "booked",
    ],
    ["a user at the closing time", { service: menu, ...user, ...atClosing }, "closed"],
    [
      "a user who booked, at the closing time",
      { service: menu, ...user, booked: true, ...atClosing },
      "booked",
    ],
    ["staff at the closing time", { service: menu, ...user, role: "staff", ...atClosing }, "book"],
    ["a user the day after", { service: menu, ...user, ...dayAfter }, "past"],
    [
      "a user who booked, the day after",
      { service: menu, ...user, booked: true, ...dayAfter },
      "past",
    ],
    [
      "a cancelled service",
      { service: cancelled(menu), ...user, booked: true, ...before },
      "cancelled",
    ],
  ] as const)("%s: %s", (_, input, expected) => {
    expect(bookingBlockState(input)).toBe(expected);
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

    [given, "cancelled"],
    [called, "serviceCancelled"],
    [myBooking(cancelled(menuService(3)), { status: "cancelled" }), "serviceCancelled"],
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
    ["a cancelled booking", given, "user", TODAY, TEST_NOW, false],
    ["a booking on a cancelled service", called, "staff", TODAY, TEST_NOW, false],
  ] as const)("%s can change: %s", (_, booking, role, day, now, expected) => {
    expect(isChangeable(booking, role, day, now)).toBe(expected);
  });
});
