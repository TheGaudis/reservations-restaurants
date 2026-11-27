import { describe, expect, it } from "vitest";

import {
  bookingBlockState,
  bookingStatus,
  isChangeable,
  pastPage,
  splitBookings,
  upcomingShown,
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

describe("pastPage", () => {
  it.each([
    [undefined, 0, { shown: 0, more: null }],
    [undefined, 4, { shown: 4, more: null }],
    [undefined, 10, { shown: 10, more: null }],
    [undefined, 40, { shown: 10, more: 20 }],
    [20, 40, { shown: 20, more: 30 }],
    [35, 40, { shown: 35, more: 45 }],
    [40, 40, { shown: 40, more: null }],
    [100, 40, { shown: 40, more: null }],
    // A count below the first step reads as the first step.
    [3, 40, { shown: 10, more: 20 }],
  ])("asked %s of %i: %o", (asked, total, expected) => {
    expect(pastPage(asked, total)).toEqual(expected);
  });
});

describe("upcomingShown", () => {
  const list = (count: number) => Array.from({ length: count }, (_, index) => index);
  it.each([
    ["none", 0, false, 0, 0],
    ["three", 3, false, 3, 0],
    ["four: all, one line would hide only one", 4, false, 4, 0],
    ["five: the soonest three", 5, false, 3, 2],
    ["thirty: the soonest three", 30, false, 3, 27],
    ["thirty, all asked for", 30, true, 30, 0],
  ])("%s", (_, count, all, shown, hidden) => {
    const result = upcomingShown(list(count), all);
    expect([result.shown.length, result.hidden]).toStrictEqual([shown, hidden]);
  });
});
