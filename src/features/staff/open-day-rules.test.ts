import { describe, expect, it } from "vitest";

import {
  editServiceProblems,
  openDayInput,
  openDayProblems,
  priceInputs,
  type MenuFieldValues,
  type OpenDayField,
  type OpenDayValues,
} from "@/features/staff/open-day-rules";
import { intl } from "@/intl/intl";
import { TODAY } from "@/test/clock";

const OPEN_DAYS = new Set(["2026-10-05", "2026-10-06", "2026-10-09"]);
const context = {
  today: TODAY,
  isOpen: (restaurant: string, iso: string) => restaurant === "pedagogique" && OPEN_DAYS.has(iso),
};

const VALID: OpenDayValues = {
  restaurant: "pedagogique",
  date: "2026-10-08",
  mode: "menu",
  menu: "Velouté, suprême de volaille, tarte fine",
  theme: "",
  note: "",
  capacity: 30,
  cutoffDate: "2026-10-08",
  cutoffTime: "10:00",
  prices: { student: "4,95", staff: "6,10", external: "9,90" },
};

const reported = (problems: Partial<Record<OpenDayField, string | undefined>> | undefined) =>
  Object.entries(problems ?? {}).filter(([, text]) => text !== undefined);

describe("openDayProblems", () => {
  it("lets a filled day through", () => {
    expect(openDayProblems(intl, VALID, context)).toBeUndefined();
  });

  it.each<[string, Partial<OpenDayValues>, OpenDayField, string]>([
    ["no restaurant", { restaurant: null }, "restaurant", "Choisissez le restaurant."],
    ["no date", { date: "", cutoffDate: "" }, "date", "Choisissez le jour du service."],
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
    [
      "an empty price",
      { prices: { ...VALID.prices, staff: "" } },
      "prices.staff",
      "Indiquez un prix en euros (ex. 4,95).",
    ],
    [
      "a price over 1 000 €",
      { prices: { ...VALID.prices, external: "1000,01" } },
      "prices.external",
      "Indiquez un prix de 1 000,00 € au plus.",
    ],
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
    expect(reported(problems).filter(([key]) => key !== field)).toStrictEqual([]);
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
      "free seats and prices typed with a point",
      { prices: { student: "0", staff: "6.1", external: "1000" } },
    ],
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
    expect(reported(problems).map(([field]) => field)).toStrictEqual([
      "date",
      "menu",
      "capacity",
      "cutoffTime",
    ]);
  });
});

describe("editServiceProblems", () => {
  const values: MenuFieldValues = {
    menu: VALID.menu,
    theme: "",
    note: "",
    capacity: 30,
    cutoffDate: "2026-10-08",
    cutoffTime: "10:00",
    prices: VALID.prices,
  };
  const day = { date: "2026-10-08", booked: 12 };

  it.each<[string, number, string | undefined]>([
    ["more seats than booked", 13, undefined],
    ["as many seats as booked", 12, undefined],
    ["fewer seats than booked", 11, "Indiquez au moins 12 couverts : ils sont déjà réservés."],
  ])("with %s: %s", (_, capacity, message) => {
    expect(editServiceProblems(intl, { ...values, capacity }, day)?.capacity).toBe(message);
  });

  it("checks the cutoff against the day of the service", () => {
    expect(
      editServiceProblems(intl, { ...values, cutoffDate: "2026-10-09" }, day)?.cutoffDate,
    ).toBe("Choisissez le jour du service ou un jour qui le précède.");
  });
});

describe("openDayInput", () => {
  it("trims the texts, reads the prices and turns the cutoff into an instant", () => {
    expect(
      openDayInput({
        ...VALID,
        menu: " Velouté\nTarte fine \n",
        theme: " Automne ",
        note: "  ",
        cutoffDate: "2026-10-07",
        cutoffTime: "18:30",
        prices: { student: "5", staff: "6,5", external: "10,00 €" },
      }),
    ).toStrictEqual({
      mode: "menu",
      restaurant: "pedagogique",
      date: "2026-10-08",
      menu: "Velouté\nTarte fine",
      theme: "Automne",
      note: "",
      capacity: 30,
      closesAt: Date.parse("2026-10-07T16:30:00.000Z"),
      prices: { student: 500, staff: 650, external: 1000 },
    });
  });

  it.each<[string, Partial<OpenDayValues>]>([
    ["no restaurant", { restaurant: null }],
    ["no date", { date: "", cutoffDate: "" }],
    ["an empty capacity", { capacity: null }],
    ["an unreadable time", { cutoffTime: "" }],
    ["an unreadable price", { prices: { ...VALID.prices, student: "?" } }],
  ])("has nothing to send with %s", (_, change) => {
    expect(openDayInput({ ...VALID, ...change })).toBeNull();
  });
});

describe("a takeaway day", () => {
  const ITEMS: OpenDayValues = {
    ...VALID,
    restaurant: "aristide",
    mode: "items",
    menu: "",
    capacity: null,
    prices: { student: "", staff: "", external: "" },
  };

  it("needs no menu, seats nor prices", () => {
    expect(openDayProblems(intl, ITEMS, context)).toBeUndefined();
  });

  it("still checks the texts and the cutoff", () => {
    expect(
      openDayProblems(
        intl,
        { ...ITEMS, theme: "x".repeat(201), cutoffDate: "2026-10-09" },
        context,
      ),
    ).toMatchObject({
      theme: "200 caractères au plus.",
      cutoffDate: "Choisissez le jour du service ou un jour qui le précède.",
    });
  });

  it("sends the texts and the cutoff only", () => {
    expect(openDayInput({ ...ITEMS, theme: " Bento " })).toStrictEqual({
      mode: "items",
      restaurant: "aristide",
      date: "2026-10-08",
      theme: "Bento",
      note: "",
      closesAt: Date.parse("2026-10-08T08:00:00.000Z"),
    });
  });
});

describe("priceInputs", () => {
  it("writes the prices of a restaurant as the fields show them", () => {
    expect(priceInputs({ student: 495, staff: 610, external: 1000 })).toStrictEqual({
      student: "4,95",
      staff: "6,10",
      external: "10,00",
    });
  });
});
