import { describe, expect, it } from "vitest";

import {
  firstFreeDay,
  openDayInput,
  openDayProblems,
  type OpenDayValues,
} from "@/features/staff/open-day-rules";
import { intl } from "@/intl/intl";
import { TODAY } from "@/test/clock";

const OPEN_DAYS = new Set(["2026-10-05", "2026-10-06", "2026-10-09"]);
const isOpenHere = (iso: string) => OPEN_DAYS.has(iso);
const context = {
  today: TODAY,
  isOpen: (restaurant: string, iso: string) => restaurant === "pedagogique" && isOpenHere(iso),
};

const VALID: OpenDayValues = {
  restaurant: "pedagogique",
  date: "2026-10-08",
  menu: "Velouté, suprême de volaille, tarte fine",
  theme: "",
  note: "",
  capacity: 30,
  cutoffDate: "2026-10-08",
  cutoffTime: "10:00",
};

describe("openDayProblems", () => {
  it("lets a filled day through", () => {
    expect(openDayProblems(intl, VALID, context)).toBeUndefined();
  });

  it.each<[string, Partial<OpenDayValues>, keyof OpenDayValues, string]>([
    ["no restaurant", { restaurant: null }, "restaurant", "Choisissez le restaurant."],
    [
      "a past date",
      { date: "2026-10-02", cutoffDate: "2026-10-02" },
      "date",
      "Choisissez la date d'aujourd'hui ou une date ultérieure.",
    ],
    [
      "a day already open",
      { date: "2026-10-09", cutoffDate: "2026-10-09" },
      "date",
      "Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour.",
    ],
    ["an empty menu", { menu: "  \n " }, "menu", "Indiquez le menu du jour."],
    ["a menu of 601 characters", { menu: "a".repeat(601) }, "menu", "600 caractères au plus."],
    ["a theme of 201 characters", { theme: "a".repeat(201) }, "theme", "200 caractères au plus."],
    ["a note of 201 characters", { note: "a".repeat(201) }, "note", "200 caractères au plus."],
    [
      "an empty capacity",
      { capacity: null },
      "capacity",
      "Indiquez un nombre de couverts supérieur à 0.",
    ],
    ["no seat", { capacity: 0 }, "capacity", "Indiquez un nombre de couverts supérieur à 0."],
    ["half a seat", { capacity: 2.5 }, "capacity", "Indiquez un nombre de couverts supérieur à 0."],
    ["501 seats", { capacity: 501 }, "capacity", "Indiquez 500 couverts au plus."],
    ["no cutoff time", { cutoffTime: "" }, "cutoffTime", "Indiquez une heure (ex. 10:00)."],
    ["an unreadable time", { cutoffTime: "10h" }, "cutoffTime", "Indiquez une heure (ex. 10:00)."],
    [
      "a cutoff after the day",
      { cutoffDate: "2026-10-09" },
      "cutoffDate",
      "Choisissez le jour du service ou un jour qui le précède.",
    ],
    [
      "a cutoff more than 60 days before",
      { date: "2026-12-10", cutoffDate: "2026-10-08" },
      "cutoffDate",
      "Choisissez un jour à 60 jours au plus du service.",
    ],
  ])("refuses %s", (_, change, field, message) => {
    const problems = openDayProblems(intl, { ...VALID, ...change }, context);
    expect(problems?.[field]).toBe(message);
    const others = Object.entries(problems ?? {}).filter(([key, text]) => key !== field && text);
    expect(others).toStrictEqual([]);
  });

  it.each<[string, Partial<OpenDayValues>]>([
    ["today", { date: TODAY, cutoffDate: TODAY }],
    ["a day open at the other restaurant only", { restaurant: "aristide", date: "2026-10-09" }],
    [
      "a cutoff already past",
      { date: "2026-10-07", cutoffDate: "2026-10-05", cutoffTime: "08:00" },
    ],
    ["a cutoff the evening before", { cutoffDate: "2026-10-07", cutoffTime: "18:30" }],
    ["a cutoff at the end of the day", { cutoffTime: "23:59" }],
    ["one seat", { capacity: 1 }],
    ["500 seats", { capacity: 500 }],
    [
      "texts at their limit",
      { menu: "a".repeat(600), theme: "b".repeat(200), note: ` ${"c".repeat(200)} ` },
    ],
  ])("accepts %s", (_, change) => {
    // Only the Restaurant Pédagogique is open, and only on 9 October.
    const isOpen = (restaurant: string, iso: string) =>
      restaurant === "pedagogique" && iso === "2026-10-09";
    expect(
      openDayProblems(intl, { ...VALID, ...change }, { today: TODAY, isOpen }),
    ).toBeUndefined();
  });

  it("reports every field at once", () => {
    const problems = openDayProblems(
      intl,
      { ...VALID, date: "2026-10-06", menu: "", capacity: null, cutoffTime: "" },
      context,
    );
    const reported = Object.entries(problems ?? {}).filter(([, text]) => text !== undefined);
    expect(reported.map(([field]) => field)).toStrictEqual([
      "date",
      "menu",
      "capacity",
      "cutoffTime",
    ]);
  });
});

describe("openDayInput", () => {
  it("trims the texts and turns the cutoff into an instant", () => {
    expect(
      openDayInput({
        ...VALID,
        menu: " Velouté\nTarte fine \n",
        theme: " Automne ",
        note: "  ",
        cutoffDate: "2026-10-07",
        cutoffTime: "18:30",
      }),
    ).toStrictEqual({
      restaurant: "pedagogique",
      date: "2026-10-08",
      menu: "Velouté\nTarte fine",
      theme: "Automne",
      note: "",
      capacity: 30,
      closesAt: Date.parse("2026-10-07T16:30:00.000Z"),
    });
  });

  it.each<[string, Partial<OpenDayValues>]>([
    ["no restaurant", { restaurant: null }],
    ["an empty capacity", { capacity: null }],
    ["an unreadable time", { cutoffTime: "" }],
  ])("has nothing to send with %s", (_, change) => {
    expect(openDayInput({ ...VALID, ...change })).toBeNull();
  });
});

describe("firstFreeDay", () => {
  it.each([
    [TODAY, "2026-10-07"],
    ["2026-10-07", "2026-10-07"],
    ["2026-10-09", "2026-10-10"],
  ])("from %s is %s", (today, day) => {
    expect(firstFreeDay(today, isOpenHere)).toBe(day);
  });
});
