import { describe, expect, it } from "vitest";

import {
  monthRange,
  plannedDates,
  plannedWeeks,
  planningTarget,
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
  const strip = (filters: DayFilters, current?: string) =>
    stripDates(DAYS, filters, current, ORDER).map((planned) => ({
      date: planned.date,
      days: ids(planned.days),
      firstOfWeek: planned.firstOfWeek,
    }));

  it("groups the restaurants of a date, in their order, and marks the first date of each week", () => {
    expect(strip({})).toEqual([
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

  it.each<[string, DayFilters, string | undefined, string[][]]>([
    [
      "« Mes jours »",
      { days: "mine" },
      undefined,
      [["pedagogique-2026-10-06"], ["pedagogique-2026-10-10"]],
    ],
    [
      "one restaurant: the other one of a date is gone",
      { at: "aristide" },
      undefined,
      [["aristide-2026-10-06"], ["aristide-2026-10-07"], ["aristide-2026-10-10"]],
    ],
    [
      "« Mes jours » on a day not followed: the day shown stays",
      { days: "mine" },
      "aristide-2026-10-07",
      [["pedagogique-2026-10-06"], ["aristide-2026-10-07"], ["pedagogique-2026-10-10"]],
    ],
    [
      "one restaurant on a day of the other: it stays beside its date",
      { at: "aristide" },
      "pedagogique-2026-10-10",
      [
        ["aristide-2026-10-06"],
        ["aristide-2026-10-07"],
        ["aristide-2026-10-10", "pedagogique-2026-10-10"],
      ],
    ],
  ])("with %s", (_, filters, current, days) => {
    expect(strip(filters, current).map((planned) => planned.days)).toEqual(days);
  });
});
