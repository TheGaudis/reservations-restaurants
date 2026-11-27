import { describe, expect, it } from "vitest";

import { factsOf, standingOf } from "@/features/booking/service-view";
import type { Service } from "@/features/services/services-query";
import { myBooking } from "@/test/bookings";
import { TEST_NOW, TODAY } from "@/test/clock";
import { menuService } from "@/test/services";

const menu = menuService(3); // Tuesday 6 October 2026, closes at 10:00 in Paris
const cancelledMenu: Service = { ...menu, status: "cancelled" };
const active = myBooking(menu);
const given = myBooking(menu, { status: "cancelled" });
const withService = myBooking(cancelledMenu, { status: "cancelled" });
const elsewhere = myBooking(menuService(3, "2026-10-08"));
const before = { today: TODAY, now: TEST_NOW };
const atClosing = { today: "2026-10-06", now: menu.closesAt };

describe("standingOf", () => {
  it.each([
    ["a visitor", { service: menu, bookings: [], role: null, ...before }, "none"],
    [
      "a booking elsewhere",
      { service: menu, bookings: [elsewhere], role: "user", ...before },
      "none",
    ],
    ["a booking", { service: menu, bookings: [active], role: "user", ...before }, "booked"],
    [
      "a booking, at the closing time",
      { service: menu, bookings: [active], role: "user", ...atClosing },
      "fixed",
    ],
    [
      "staff's booking, at the closing time",
      { service: menu, bookings: [active], role: "staff", ...atClosing },
      "booked",
    ],
    [
      "a booking it cancelled",
      { service: menu, bookings: [given], role: "user", ...before },
      "none",
    ],
    [
      "a booking cancelled, then another",
      { service: menu, bookings: [given, active], role: "user", ...before },
      "booked",
    ],
    [
      "a service cancelled under a booking",
      { service: cancelledMenu, bookings: [withService], role: "user", ...before },
      "serviceCancelled",
    ],
    [
      "a cancelled service without booking",
      { service: cancelledMenu, bookings: [elsewhere], role: "user", ...before },
      "none",
    ],
  ] as const)("%s: %s", (_, input, expected) => {
    expect(standingOf(input).kind).toBe(expected);
  });
});

describe("factsOf", () => {
  it.each([
    ["open", "none", true, { seats: true, prices: true, cutoff: "until" }],
    // Staff still book past the closing time, which the page then states.
    ["open", "none", false, { seats: true, prices: true, cutoff: "closedSince" }],
    ["full", "none", true, { seats: false, prices: true, cutoff: "until" }],
    ["closed", "none", false, { seats: false, prices: true, cutoff: null }],
    ["open", "booked", true, { seats: true, prices: true, cutoff: null }],
    ["full", "booked", true, { seats: true, prices: true, cutoff: null }],
    ["closed", "fixed", false, { seats: false, prices: true, cutoff: null }],
    ["past", "fixed", false, { seats: false, prices: true, cutoff: null }],
    ["past", "none", false, { seats: false, prices: true, cutoff: null }],
    ["cancelled", "none", true, { seats: false, prices: false, cutoff: null }],
    ["cancelled", "serviceCancelled", true, { seats: false, prices: false, cutoff: null }],
  ] as const)("%s, %s, before the cutoff %s: %o", (state, standing, beforeCutoff, expected) => {
    expect(factsOf(state, standing, beforeCutoff)).toEqual(expected);
  });
});
