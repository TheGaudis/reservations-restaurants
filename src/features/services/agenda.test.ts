import { describe, expect, it } from "vitest";

import {
  anchorDate,
  byDate,
  byWeek,
  cutoffWhen,
  dayName,
  foldAgenda,
  isQuietDate,
  itemsShown,
  monthNeedsYear,
  monthsToShow,
  itemStock,
  needsYear,
  offerOf,
  ownCount,
  priceShown,
  ribbonDays,
  seatsShown,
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
    [
      "a menu, for a visitor",
      menuService(3),
      null,
      { kind: "tiers", student: 495, staff: 610, external: 990 },
    ],
    // Each item says its price.
    ["a takeaway day", itemsService(), "student", null],
    ["a takeaway day, for a visitor", itemsService(), null, null],
  ] as const)("%s", (_, service, tier, expected) => {
    expect(priceShown(service, tier)).toStrictEqual(expected);
  });
});

describe("seatsShown", () => {
  it.each([
    ["most seats free", menuService(3), { left: 27, few: false }],
    ["half free", menuService(15), { left: 15, few: false }],
    ["fewer than half free", menuService(22), { left: 8, few: true }],
    ["one left", menuService(29), { left: 1, few: true }],
    ["full", menuService(30), { left: 0, few: true }],
    ["a takeaway day", itemsService(), null],
  ])("%s: %j", (_, service, expected) => {
    expect(seatsShown(service)).toStrictEqual(expected);
  });
});

describe("itemsShown", () => {
  const items = (count: number) => Array.from({ length: count }, (_, index) => index);
  it.each([
    ["none", 0, { shown: [], more: 0 }],
    ["three", 3, { shown: [0, 1, 2], more: 0 }],
    ["five, every one", 5, { shown: [0, 1, 2, 3, 4], more: 0 }],
    // Never one line to hide one item: four, then the two others counted.
    ["six", 6, { shown: [0, 1, 2, 3], more: 2 }],
    ["nine", 9, { shown: [0, 1, 2, 3], more: 5 }],
  ])("%s: %j", (_, count, expected) => {
    expect(itemsShown(items(count))).toStrictEqual(expected);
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

/** One date per day of `days`, its one service to book unless marked `x` (closed). */
const term = (...days: string[]): AgendaDate[] =>
  days.map((day) => {
    const date = day.replace("x", "");
    return { date, entries: [entry(date, "pedagogique", day.endsWith("x") ? "closed" : "book")] };
  });

describe("foldAgenda", () => {
  it.each([
    [
      "the week of the first service to book and the two after; a month with more left folds",
      term(
        "2026-10-05",
        "2026-10-07",
        "2026-10-13",
        "2026-10-20",
        "2026-10-25",
        "2026-10-26",
        "2026-10-27",
        "2026-10-28",
        "2026-10-29",
        "2026-10-30",
        "2026-11-02",
      ),
      "2026-10-25",
      [
        ["2026-10", 5],
        ["2026-11", 1],
      ],
    ],
    [
      "the rest of the month too, when it holds three services or fewer",
      term(
        "2026-10-05",
        "2026-10-07",
        "2026-10-13",
        "2026-10-20",
        "2026-10-26",
        "2026-10-28",
        "2026-11-02",
      ),
      "2026-10-28",
      [["2026-11", 1]],
    ],
    [
      "today closed this morning stays, and does not start the weeks",
      term(
        "2026-10-05x",
        "2026-10-12",
        "2026-10-14",
        "2026-10-19",
        "2026-10-26",
        "2026-11-02",
        "2026-11-09",
      ),
      "2026-10-26",
      [["2026-11", 2]],
    ],
    [
      "stretched until it holds three services to book",
      term(
        "2026-10-05",
        "2026-10-20x",
        "2026-11-03",
        "2026-11-16",
        "2026-11-17",
        "2026-11-18",
        "2026-11-19",
        "2026-11-20",
        "2026-12-01",
      ),
      "2026-11-16",
      [
        ["2026-11", 4],
        ["2026-12", 1],
      ],
    ],
    ["nothing to book: nothing folds", term("2026-10-05x", "2026-11-20x"), "2026-11-20", []],
  ])("%s", (_, dates, lastShown, later) => {
    const folded = foldAgenda(dates);
    expect(folded.near.at(-1)?.date).toBe(lastShown);
    expect(folded.later.map((month) => [month.month, month.count])).toStrictEqual(later);
    expect(folded.near.length + folded.later.flatMap((month) => month.dates).length).toBe(
      dates.length,
    );
  });
});

describe("anchorDate", () => {
  it.each([
    ["a date", "date-2026-12-03", "2026-12-03"],
    ["the row of a service", "service-2026-12-03-pedagogique", "2026-12-03"],
    ["no anchor", "", undefined],
    ["something else", "home-agenda", undefined],
    ["a date cut short", "date-2026-12", undefined],
  ])("%s (%s): %s", (_, hash, expected) => {
    expect(anchorDate(hash)).toBe(expected);
  });
});

describe("monthsToShow", () => {
  // In full up to 26 October, then October's tail and November fold.
  const { later } = foldAgenda(
    term(
      "2026-10-05",
      "2026-10-07",
      "2026-10-13",
      "2026-10-20",
      "2026-10-25",
      "2026-10-26",
      "2026-10-27",
      "2026-10-28",
      "2026-10-29",
      "2026-10-30",
      "2026-11-02",
    ),
  );
  it.each([
    ["a date in full", "2026-10-13", undefined, undefined],
    ["a date in full, others unfolded", "2026-10-13", ["2026-11"], ["2026-11"]],
    // October is shown in full up to the 25th: only its folded tail unfolds.
    ["a date of a folded month that started in full", "2026-10-28", undefined, ["2026-10"]],
    ["a date of a folded month", "2026-11-02", undefined, ["2026-11"]],
    ["beside a month already unfolded", "2026-11-02", ["2026-10"], ["2026-10", "2026-11"]],
    ["in a month already unfolded", "2026-11-02", ["2026-11"], ["2026-11"]],
  ])("%s (%s, %j): %j", (_, date, unfolded, expected) => {
    expect(monthsToShow(date, later, unfolded)).toStrictEqual(expected);
  });
});

describe("ribbonDays", () => {
  it("names a month above its first date, and parts the weeks", () => {
    const days = ribbonDays(
      term("2026-10-05", "2026-10-07", "2026-10-13", "2026-11-02", "2026-12-01", "2026-12-02"),
    );
    expect(
      days.map(({ date, startsMonth, aloneInMonth, startsWeek }) => [
        date.date,
        startsMonth,
        aloneInMonth,
        startsWeek,
      ]),
    ).toStrictEqual([
      ["2026-10-05", true, false, false],
      ["2026-10-07", false, false, false],
      ["2026-10-13", false, false, true],
      ["2026-11-02", true, true, true],
      ["2026-12-01", true, false, true],
      ["2026-12-02", false, false, false],
    ]);
  });
});

describe("monthNeedsYear", () => {
  it.each([
    ["this year", "2026-12-01", false],
    ["next year", "2027-01-04", true],
    ["far ahead", "2931-03-06", true],
  ])("%s (%s): %s", (_, date, expected) => {
    expect(monthNeedsYear(date, TODAY)).toBe(expected);
  });
});
