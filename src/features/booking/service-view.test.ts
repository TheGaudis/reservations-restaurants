import { describe, expect, it } from "vitest";

import {
  factsOf,
  lastActOf,
  standingOf,
  ticketOf,
  ticketOpen,
} from "@/features/booking/service-view";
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
    ["open", "none", true, { seats: true, prices: "all", cutoff: "until" }],
    // Staff still book past the closing time, which the page then states.
    ["open", "none", false, { seats: true, prices: "all", cutoff: "closedSince" }],
    ["full", "none", true, { seats: false, prices: "all", cutoff: "until" }],
    ["closed", "none", false, { seats: false, prices: "all", cutoff: null }],
    // The ticket says the booking: the card keeps the account's own price, and no count.
    ["open", "booked", true, { seats: false, prices: "own", cutoff: null }],
    ["full", "booked", true, { seats: false, prices: "own", cutoff: null }],
    ["closed", "fixed", false, { seats: false, prices: "own", cutoff: null }],
    ["past", "fixed", false, { seats: false, prices: "own", cutoff: null }],
    ["past", "none", false, { seats: false, prices: "all", cutoff: null }],
    ["cancelled", "none", true, { seats: false, prices: null, cutoff: null }],
    ["cancelled", "serviceCancelled", true, { seats: false, prices: null, cutoff: null }],
  ] as const)("%s, %s, before the cutoff %s: %o", (state, standing, beforeCutoff, expected) => {
    expect(factsOf(state, standing, beforeCutoff)).toEqual(expected);
  });
});

describe("ticketOf", () => {
  const input = { service: menu, role: "user", ...before } as const;
  it.each([
    ["nothing booked", [], false, null],
    ["a booking", [active], false, "booked"],
    ["a booking it cancelled, on a later visit", [given], false, null],
    ["a booking it just cancelled", [given], true, "cancelled"],
    ["a booking cancelled, then another", [given, active], true, "booked"],
    ["a booking elsewhere, just cancelled", [elsewhere], true, null],
  ] as const)("%s: %s", (_, bookings, justCancelled, expected) => {
    const ticket = ticketOf(standingOf({ ...input, bookings }), bookings, menu.id, justCancelled);
    expect(ticket === null ? null : ticket.kind).toBe(expected);
  });

  it("names the booking of a service cancelled under it", () => {
    const bookings = [withService];
    const standing = standingOf({ ...input, service: cancelledMenu, bookings });
    expect(ticketOf(standing, bookings, menu.id, false)).toEqual({
      kind: "serviceCancelled",
      booking: withService,
    });
  });
});

describe("ticketOpen", () => {
  const rest = { chosen: undefined, changing: false, lastAct: null, pastDay: false } as const;
  it.each([
    // A later visit: one line, unfolded on demand.
    ["a booking", { kind: "booked" }, false],
    ["a booking, unfolded by the account", { kind: "booked", chosen: "open" }, true],
    // The confirmation of what was just done.
    ["a booking just made", { kind: "booked", lastAct: "booked" }, true],
    ["a booking just changed", { kind: "booked", lastAct: "updated" }, true],
    [
      "a booking just made, then folded",
      { kind: "booked", lastAct: "booked", chosen: "closed" },
      false,
    ],
    // The change form is in the ticket.
    ["a booking being changed", { kind: "booked", changing: true }, true],
    [
      "a booking being changed, folded before",
      { kind: "booked", changing: true, chosen: "closed" },
      true,
    ],
    // What the account must read.
    ["a booking past its cutoff", { kind: "fixed" }, true],
    ["a booking past its cutoff, folded", { kind: "fixed", chosen: "closed" }, false],
    ["a booking of a day over", { kind: "fixed", pastDay: true }, false],
    ["a service cancelled under a booking", { kind: "serviceCancelled" }, true],
    ["a booking just cancelled", { kind: "cancelled", lastAct: "cancelled" }, true],
  ] as const)("%s: %s", (_, input, expected) => {
    expect(ticketOpen({ ...rest, ...input })).toBe(expected);
  });
});

describe("lastActOf", () => {
  const act = (name: "booked" | "updated" | "cancelled", succeeded: boolean, at: number) => ({
    act: name,
    succeeded,
    at,
  });
  it.each([
    ["nothing done", [act("booked", false, 0), act("cancelled", false, 0)], null],
    ["a booking", [act("booked", true, 1), act("cancelled", false, 0)], "booked"],
    ["a booking, then a cancel", [act("booked", true, 1), act("cancelled", true, 2)], "cancelled"],
    [
      "a cancel, then a booking again",
      [act("booked", true, 3), act("updated", true, 1), act("cancelled", true, 2)],
      "booked",
    ],
    [
      "a cancel refused after a change",
      [act("updated", true, 1), act("cancelled", false, 2)],
      "updated",
    ],
  ] as const)("%s: %s", (_, acts, expected) => {
    expect(lastActOf(acts)).toBe(expected);
  });
});
