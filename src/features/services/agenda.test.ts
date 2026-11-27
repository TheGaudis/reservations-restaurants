import { describe, expect, it } from "vitest";

import {
  byDate,
  byWeek,
  cutoffWhen,
  dayName,
  fewSeatsLeft,
  isQuietDate,
  itemStock,
  needsYear,
  offerOf,
  ownCount,
  priceShown,
  showsCutoff,
  weekName,
  type AgendaDate,
  type AgendaEntry,
  type Offer,
} from "@/features/services/agenda";
import type { Service } from "@/features/services/services-query";
import { myBooking, myOrder } from "@/test/bookings";
import { itemsService, menuService } from "@/test/services";

const TODAY = "2026-10-05"; // a Monday

/** An entry of the agenda: a menu service of `restaurant` on `date`, offering `offer`. */
function entry(date: string, restaurant = "pedagogique", offer: Offer = "book"): AgendaEntry {
  const service: Service = { ...menuService(3, date), restaurant };
  return { service, restaurantName: restaurant, offer, booking: undefined };
}

describe("dayName", () => {
  it.each([
    ["2026-10-05", "today"],
    ["2026-10-06", "tomorrow"],
    ["2026-10-07", "date"],
    ["2026-10-04", "date"],
  ])("%s: %s", (date, expected) => {
    expect(dayName(date, TODAY)).toBe(expected);
  });
});

describe("needsYear", () => {
  it.each([
    ["later this year", "2026-12-31", false],
    ["early next year", "2027-01-04", false],
    ["the day before the same day next year", "2027-10-04", false],
    ["the same day next year", "2027-10-05", true],
    ["far ahead", "2931-03-06", true],
  ])("%s (%s): %s", (_, date, expected) => {
    expect(needsYear(date, TODAY)).toBe(expected);
  });
});

describe("weekName", () => {
  it.each([
    ["Monday of this week", "2026-10-05", "thisWeek"],
    ["the Sunday of this week", "2026-10-11", "thisWeek"],
    ["the next Monday", "2026-10-12", "nextWeek"],
    ["the Sunday after", "2026-10-18", "nextWeek"],
    ["two weeks on", "2026-10-19", "later"],
  ])("%s: %s", (_, date, expected) => {
    expect(weekName(date, "2026-10-08")).toBe(expected);
  });
});

describe("byDate", () => {
  it("groups by date, in the order of the restaurants", () => {
    const dates = byDate(
      [entry("2026-10-06", "aristide"), entry("2026-10-06", "pedagogique"), entry("2026-10-08")],
      ["pedagogique", "aristide"],
    );
    expect(
      dates.map((date) => [date.date, date.entries.map((one) => one.service.restaurant)]),
    ).toStrictEqual([
      ["2026-10-06", ["pedagogique", "aristide"]],
      ["2026-10-08", ["pedagogique"]],
    ]);
  });
});

describe("byWeek", () => {
  it("groups dates by week, naming each, and lists no empty week", () => {
    const dates: AgendaDate[] = ["2026-10-06", "2026-10-09", "2026-10-13", "2026-10-28"].map(
      (date) => ({ date, entries: [entry(date)] }),
    );
    expect(
      byWeek(dates, TODAY).map((week) => [week.monday, week.name, week.dates.length]),
    ).toStrictEqual([
      ["2026-10-05", "thisWeek", 2],
      ["2026-10-12", "nextWeek", 1],
      ["2026-10-26", "later", 1],
    ]);
  });
});

describe("isQuietDate", () => {
  it.each([
    ["one service to book", ["book"], false],
    ["one closed", ["closed"], true],
    ["one full and one to order", ["full", "order"], false],
    ["closed and sold out", ["closed", "soldOut"], true],
    ["one's own booking, closed since", ["booked"], false],
  ] as const)("%s: %s", (_, offers, expected) => {
    const date = { date: TODAY, entries: offers.map((offer) => entry(TODAY, "a", offer)) };
    expect(isQuietDate(date)).toBe(expected);
  });
});

describe("offerOf", () => {
  const noItems = itemsService("2026-10-08", []);
  it.each([
    ["a menu open", menuService(3), "open", false, "book"],
    ["a menu booked", menuService(3), "open", true, "booked"],
    ["a menu booked after the cutoff", menuService(3), "closed", true, "booked"],
    ["a menu closed", menuService(3), "closed", false, "closed"],
    ["a menu full", menuService(30), "full", false, "full"],
    ["a takeaway day open", itemsService(), "open", false, "order"],
    ["a takeaway day ordered", itemsService(), "full", true, "ordered"],
    ["a takeaway day sold out", itemsService(), "full", false, "soldOut"],
    ["a takeaway day closed", itemsService(), "closed", false, "closed"],
    ["a takeaway day without items yet", noItems, "full", false, "soon"],
  ] as const)("%s: %s", (_, service, state, booked, expected) => {
    expect(offerOf(service, state, booked)).toBe(expected);
  });
});

describe("priceShown", () => {
  it.each([
    ["a menu, for a student", menuService(3), "student", { kind: "tier", cents: 495 }],
    ["a menu, for staff", menuService(3), "staff", { kind: "tier", cents: 610 }],
    ["a menu, for a visitor", menuService(3), null, { kind: "from", cents: 495 }],
    // The bowl, sold out, is cheaper than the lasagne but not on offer.
    ["a takeaway day", itemsService(), "student", { kind: "from", cents: 150 }],
    ["a takeaway day without items", itemsService("2026-10-08", []), null, null],
  ] as const)("%s", (_, service, tier, expected) => {
    expect(priceShown(service, tier)).toStrictEqual(expected);
  });
});

describe("fewSeatsLeft", () => {
  it.each([
    ["most seats free", menuService(3), null],
    ["fewer than half free", menuService(22), 8],
    ["full", menuService(30), null],
    ["a takeaway day", itemsService(), null],
  ])("%s: %s", (_, service, expected) => {
    expect(fewSeatsLeft(service)).toStrictEqual(expected);
  });
});

describe("itemStock", () => {
  it.each([
    ["plenty left", 20, null],
    ["four left", 4, null],
    ["three left", 3, { kind: "few", left: 3 }],
    ["one left", 1, { kind: "few", left: 1 }],
    ["none left", 0, { kind: "soldOut" }],
  ])("%s: %j", (_, left, expected) => {
    expect(itemStock({ left })).toStrictEqual(expected);
  });
});

describe("cutoffWhen", () => {
  it.each([
    ["10:00 on the day", Date.parse("2026-10-06T08:00:00Z"), "sameDay"],
    ["18:00 the day before", Date.parse("2026-10-05T16:00:00Z"), "dayBefore"],
    ["two days before", Date.parse("2026-10-04T08:00:00Z"), "other"],
    // 22:30 UTC on the 5th is already the 6th in Paris.
    ["just after midnight in Paris", Date.parse("2026-10-05T22:30:00Z"), "sameDay"],
  ])("%s: %s", (_, closesAt, expected) => {
    expect(cutoffWhen("2026-10-06", closesAt)).toBe(expected);
  });
});

describe("showsCutoff", () => {
  it.each([
    ["book", true],
    ["order", true],
    ["booked", false],
    ["ordered", false],
    ["closed", false],
    ["full", false],
  ] as const)("%s: %s", (offer, expected) => {
    expect(showsCutoff(offer)).toBe(expected);
  });
});

describe("ownCount", () => {
  it.each([
    ["the seats of a booking", myBooking(menuService()), 3],
    ["the portions of an order", myOrder(itemsService()), 3],
  ])("%s", (_, booking, expected) => {
    expect(ownCount(booking)).toBe(expected);
  });
});
