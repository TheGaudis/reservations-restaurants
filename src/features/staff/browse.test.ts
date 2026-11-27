import { describe, expect, it } from "vitest";

import {
  emptyWeekCreateDate,
  foldPastDates,
  monthRange,
  plannedDates,
  plannedWeeks,
  planningTarget,
  restaurantsToAdd,
  stripDates,
  stripRange,
  weeksRange,
} from "@/features/staff/browse";
import type { DayFilters } from "@/features/staff/next-service";

interface Day {
  id: string;
  date: string;
  restaurant: string;
  status: "draft" | "open" | "cancelled";
  following: boolean;
}

const day = (
  date: string,
  restaurant: string,
  { status = "open", following = false }: Partial<Pick<Day, "status" | "following">> = {},
): Day => ({ id: `${restaurant}-${date}`, date, restaurant, status, following });

// The order of `restaurants.list`.
const ORDER = ["aristide", "pedagogique"];
const TODAY = "2026-10-05"; // A Monday.

// In date order, as `services.staffList` answers; both restaurants on Tuesday 6 and on Saturday 10.
const DAYS = [
  day("2026-10-06", "aristide"),
  day("2026-10-06", "pedagogique", { following: true }),
  day("2026-10-07", "aristide", { status: "draft" }),
  day("2026-10-10", "pedagogique", { following: true }),
  day("2026-10-10", "aristide"),
  day("2026-10-14", "pedagogique", { status: "cancelled" }),
];

const ids = (days: readonly Day[]) => days.map((listed) => listed.id);

describe("weeksRange", () => {
  it.each([
    ["six weeks from this Monday", {}, { from: "2026-10-05", to: "2026-11-15" }],
    ["from the Monday of `from`", { from: "2026-09-23" }, { from: "2026-09-21", to: "2026-11-15" }],
    ["up to the Sunday of `to`", { to: "2026-12-02" }, { from: "2026-10-05", to: "2026-12-06" }],
    [
      "a later `from` with six weeks after it, a `to` before it ignored",
      { from: "2026-12-07", to: "2026-11-01" },
      { from: "2026-12-07", to: "2027-01-17" },
    ],
  ])("%s", (_, search, range) => {
    expect(weeksRange(search, TODAY)).toEqual(range);
  });
});

describe("monthRange", () => {
  it.each([
    ["October 2026, starting on Thursday", "2026-10-20", "2026-09-28", "2026-11-08"],
    ["February 2027, starting on Monday", "2027-02-28", "2027-02-01", "2027-03-14"],
    ["November 2026, starting on Sunday", "2026-11-01", "2026-10-26", "2026-12-06"],
  ])("six whole weeks around %s", (_, on, from, to) => {
    expect(monthRange(on)).toEqual({ from, to });
  });
});

describe("stripRange", () => {
  it.each([
    ["a Monday", "2026-10-05", "2026-09-28", "2026-10-25"],
    ["a Wednesday", "2026-10-07", "2026-09-28", "2026-10-25"],
    ["a Sunday", "2026-10-11", "2026-09-28", "2026-10-25"],
    ["a date across a year", "2026-12-31", "2026-12-21", "2027-01-17"],
  ])("four whole weeks from the week before %s", (_, date, from, to) => {
    expect(stripRange(date)).toEqual({ from, to });
  });
});

describe("planningTarget", () => {
  it.each([
    ["the month of a date", "month", "2027-01-12", { search: { on: "2027-01-12" }, hash: "" }],
    ["a date of the default weeks", "list", "2026-10-21", { search: {}, hash: "day-2026-10-21" }],
    [
      "a past date",
      "list",
      "2026-09-02",
      { search: { from: "2026-08-31" }, hash: "day-2026-09-02" },
    ],
    [
      "a date after the default weeks",
      "list",
      "2027-01-12",
      { search: { from: "2027-01-11" }, hash: "day-2027-01-12" },
    ],
  ] as const)("%s", (_, view, date, target) => {
    expect(planningTarget(view, date, TODAY)).toEqual(target);
  });
});

describe("plannedDates", () => {
  const week = { from: "2026-10-05", to: "2026-10-11" };

  it("lists every date of the range, both restaurants of a date in their order", () => {
    const dates = plannedDates(DAYS, {}, week, ORDER);
    expect(dates.map((planned) => planned.date)).toEqual([
      "2026-10-05",
      "2026-10-06",
      "2026-10-07",
      "2026-10-08",
      "2026-10-09",
      "2026-10-10",
      "2026-10-11",
    ]);
    expect(ids(dates[1]?.days ?? [])).toEqual(["aristide-2026-10-06", "pedagogique-2026-10-06"]);
    // The answer lists Pédagogique first on Saturday 10: the order is the restaurants'.
    expect(ids(dates[5]?.days ?? [])).toEqual(["aristide-2026-10-10", "pedagogique-2026-10-10"]);
  });

  it("puts the restaurants in the order given", () => {
    const dates = plannedDates(DAYS, {}, week, ["pedagogique", "aristide"]);
    expect(ids(dates[1]?.days ?? [])).toEqual(["pedagogique-2026-10-06", "aristide-2026-10-06"]);
  });

  it.each<[string, DayFilters, Record<string, string[]>, string[]]>([
    [
      "no filter",
      {},
      {
        "2026-10-06": ["aristide-2026-10-06", "pedagogique-2026-10-06"],
        "2026-10-07": ["aristide-2026-10-07"],
      },
      ["2026-10-05", "2026-10-08", "2026-10-09", "2026-10-11"],
    ],
    [
      "« Mes jours »",
      { days: "mine" },
      { "2026-10-06": ["pedagogique-2026-10-06"], "2026-10-07": [] },
      ["2026-10-05", "2026-10-08", "2026-10-09", "2026-10-11"],
    ],
    [
      "one restaurant",
      { at: "pedagogique" },
      { "2026-10-06": ["pedagogique-2026-10-06"], "2026-10-07": [] },
      ["2026-10-05", "2026-10-07", "2026-10-08", "2026-10-09", "2026-10-11"],
    ],
  ])("with %s: the days left, and the dates nothing opens", (_, filters, kept, nothing) => {
    const dates = plannedDates(DAYS, filters, week, ORDER);
    for (const [date, expected] of Object.entries(kept)) {
      expect(ids(dates.find((planned) => planned.date === date)?.days ?? [])).toEqual(expected);
    }
    expect(dates.filter((planned) => planned.nothing).map((planned) => planned.date)).toEqual(
      nothing,
    );
  });

  it("marks the weekend", () => {
    const dates = plannedDates(DAYS, {}, week, ORDER);
    expect(dates.filter((planned) => planned.weekend).map((planned) => planned.date)).toEqual([
      "2026-10-10",
      "2026-10-11",
    ]);
  });
});

describe("plannedWeeks", () => {
  const range = { from: "2026-10-05", to: "2026-10-18" };
  const shown = (filters: DayFilters, picked?: string) =>
    plannedWeeks(DAYS, filters, range, ORDER, picked).map((week) => ({
      monday: week.monday,
      dates: week.dates.map((planned) => planned.date),
    }));

  it.each<[string, DayFilters, string | undefined, string[][]]>([
    [
      "every weekday, and a weekend date only when planned",
      {},
      undefined,
      [
        ["2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09", "2026-10-10"],
        ["2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-16"],
      ],
    ],
    [
      "with « Mes jours », only the dates of followed days",
      { days: "mine" },
      undefined,
      [["2026-10-06", "2026-10-10"], []],
    ],
    [
      "with one restaurant, its days and the weekdays it does not open",
      { at: "aristide" },
      undefined,
      [
        ["2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09", "2026-10-10"],
        ["2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-16"],
      ],
    ],
    [
      "a picked date kept, even a Sunday",
      { days: "mine" },
      "2026-10-11",
      [["2026-10-06", "2026-10-10", "2026-10-11"], []],
    ],
  ])("%s", (_, filters, picked, dates) => {
    expect(shown(filters, picked)).toEqual([
      { monday: "2026-10-05", dates: dates[0] },
      { monday: "2026-10-12", dates: dates[1] },
    ]);
  });
});

describe("stripDates", () => {
  it("groups the restaurants of a date, in their order, and marks the first date of each week", () => {
    expect(
      stripDates(DAYS, ORDER).map((planned) => ({
        date: planned.date,
        days: ids(planned.days),
        firstOfWeek: planned.firstOfWeek,
      })),
    ).toEqual([
      {
        date: "2026-10-06",
        days: ["aristide-2026-10-06", "pedagogique-2026-10-06"],
        firstOfWeek: true,
      },
      { date: "2026-10-07", days: ["aristide-2026-10-07"], firstOfWeek: false },
      {
        date: "2026-10-10",
        days: ["aristide-2026-10-10", "pedagogique-2026-10-10"],
        firstOfWeek: false,
      },
      { date: "2026-10-14", days: ["pedagogique-2026-10-14"], firstOfWeek: true },
    ]);
  });
});

describe("planningTarget, later in the week", () => {
  const WEDNESDAY = "2026-10-07";

  it.each([
    [
      "a past date of this week, which the list folds without `from`",
      "2026-10-05",
      { search: { from: "2026-10-05" }, hash: "day-2026-10-05" },
    ],
    ["today", WEDNESDAY, { search: {}, hash: "day-2026-10-07" }],
    ["a later date of this week", "2026-10-09", { search: {}, hash: "day-2026-10-09" }],
  ])("%s", (_, date, target) => {
    expect(planningTarget("list", date, WEDNESDAY)).toEqual(target);
  });
});

describe("plannedWeeks, empty weeks", () => {
  const range = { from: "2026-10-05", to: "2026-10-25" };

  it.each<[string, DayFilters, boolean[]]>([
    ["a week without any day, of either restaurant", {}, [false, false, true]],
    ["a week without a day of the restaurant chosen", { at: "aristide" }, [false, true, true]],
    ["never with « Mes jours », which says it in words", { days: "mine" }, [false, false, false]],
  ])("%s", (_, filters, empty) => {
    expect(plannedWeeks(DAYS, filters, range, ORDER).map((week) => week.empty)).toEqual(empty);
  });
});

describe("foldPastDates", () => {
  const range = { from: "2026-10-05", to: "2026-10-25" };
  const folded = (today: string, unfolded: boolean) =>
    foldPastDates(plannedWeeks(DAYS, {}, range, ORDER), today, unfolded).map((week) => ({
      folded: week.folded,
      first: week.dates[0]?.date,
    }));

  it.each<[string, string, boolean, { folded: number; first: string | undefined }[]]>([
    [
      "nothing on a Monday",
      "2026-10-05",
      false,
      [
        { folded: 0, first: "2026-10-05" },
        { folded: 0, first: "2026-10-12" },
        { folded: 0, first: "2026-10-19" },
      ],
    ],
    [
      "the dates before today in this week",
      "2026-10-07",
      false,
      [
        { folded: 2, first: "2026-10-07" },
        { folded: 0, first: "2026-10-12" },
        { folded: 0, first: "2026-10-19" },
      ],
    ],
    [
      "nothing once the URL says where the list starts",
      "2026-10-07",
      true,
      [
        { folded: 0, first: "2026-10-05" },
        { folded: 0, first: "2026-10-12" },
        { folded: 0, first: "2026-10-19" },
      ],
    ],
    [
      "nothing in an empty week, which stays one row",
      "2026-10-21",
      false,
      [
        { folded: 0, first: "2026-10-05" },
        { folded: 0, first: "2026-10-12" },
        { folded: 0, first: "2026-10-19" },
      ],
    ],
    [
      "the past dates of a later week, once it is this week",
      "2026-10-16",
      false,
      [
        { folded: 0, first: "2026-10-05" },
        { folded: 4, first: "2026-10-16" },
        { folded: 0, first: "2026-10-19" },
      ],
    ],
  ])("%s", (_, today, unfolded, expected) => {
    expect(folded(today, unfolded)).toEqual(expected);
  });

  it("counts the past dates shown, a planned Saturday included", () => {
    const [week] = foldPastDates(plannedWeeks(DAYS, {}, range, ORDER), "2026-10-11", false);
    expect(week?.folded).toBe(6);
    expect(week?.dates).toEqual([]);
  });
});

describe("emptyWeekCreateDate", () => {
  it.each([
    ["the Monday of a coming week", "2026-10-12", "2026-10-07", "2026-10-12"],
    ["the Monday of this week, today", "2026-10-05", "2026-10-05", "2026-10-05"],
    ["today once the Monday is past", "2026-10-05", "2026-10-07", "2026-10-07"],
    ["today on its Sunday", "2026-10-05", "2026-10-11", "2026-10-11"],
    ["none for a past week", "2026-09-28", "2026-10-05", undefined],
  ])("%s", (_, monday, today, expected) => {
    expect(emptyWeekCreateDate(monday, today)).toBe(expected);
  });
});

describe("restaurantsToAdd", () => {
  const ON_6 = { date: "2026-10-06", days: [day("2026-10-06", "pedagogique")] };
  const BOTH_6 = { date: "2026-10-06", days: DAYS.slice(0, 2) };
  const DRAFT_7 = { date: "2026-10-07", days: [DAYS[2] as Day] };
  const NOTHING_8 = { date: "2026-10-08", days: [] };

  it.each<[string, { date: string; days: Day[] }, DayFilters, string, string[]]>([
    ["the restaurant without a day that date", ON_6, {}, TODAY, ["aristide"]],
    ["none when both open", BOTH_6, {}, TODAY, []],
    ["the other restaurant beside a draft", DRAFT_7, {}, TODAY, ["pedagogique"]],
    ["both on a date with nothing planned", NOTHING_8, {}, TODAY, ["aristide", "pedagogique"]],
    [
      "the filtered one on a date with nothing planned",
      NOTHING_8,
      { at: "aristide" },
      TODAY,
      ["aristide"],
    ],
    ["none on a past date with nothing planned", NOTHING_8, {}, "2026-10-09", []],
    [
      "none on a date with nothing planned with « Mes jours »",
      NOTHING_8,
      { days: "mine" },
      TODAY,
      [],
    ],
    ["none on a past date", ON_6, {}, "2026-10-07", []],
    ["today included", ON_6, {}, "2026-10-06", ["aristide"]],
    ["only the restaurant the filter leaves", ON_6, { at: "pedagogique" }, TODAY, []],
    ["the restaurant the filter leaves", DRAFT_7, { at: "pedagogique" }, TODAY, ["pedagogique"]],
    ["none with « Mes jours »", ON_6, { days: "mine" }, TODAY, []],
  ])("%s", (_, planned, filters, today, expected) => {
    expect(restaurantsToAdd(planned, ORDER, filters, today)).toEqual(expected);
  });
});
