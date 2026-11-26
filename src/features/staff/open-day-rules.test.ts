import { describe, expect, it } from "vitest";

import {
  draftInput,
  draftProblems,
  editServiceProblems,
  itemsDayInput,
  itemsDayProblems,
  menuInput,
  priceInputs,
  type DraftValues,
  type MenuFieldValues,
  type OpenDayField,
} from "@/features/staff/open-day-rules";
import { intl } from "@/intl/intl";
import { TODAY } from "@/test/clock";

const OPEN_DAYS = new Set(["2026-10-05", "2026-10-06", "2026-10-09"]);
const context = {
  today: TODAY,
  isOpen: (restaurant: string, iso: string) => restaurant === "pedagogique" && OPEN_DAYS.has(iso),
};

const DRAFT: DraftValues = { restaurant: "pedagogique", date: "2026-10-08", mode: "menu" };

/** A filled menu day on 8 October 2026. */
const VALID: MenuFieldValues = {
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

describe("draftProblems", () => {
  it("lets a restaurant and a free day through", () => {
    expect(draftProblems(intl, DRAFT, context)).toBeUndefined();
  });

  it.each<[string, Partial<DraftValues>, OpenDayField, string]>([
    ["no restaurant", { restaurant: null }, "restaurant", "Choisissez le restaurant."],
    ["no date", { date: "" }, "date", "Choisissez le jour du service."],
    [
      "a past date",
      { date: "2026-10-02" },
      "date",
      "Choisissez la date d'aujourd'hui ou une date ultérieure.",
    ],
    [
      "a day already open",
      { date: "2026-10-09" },
      "date",
      "Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour.",
    ],
  ])("refuses %s", (_, change, field, message) => {
    const problems = draftProblems(intl, { ...DRAFT, ...change }, context);
    expect(problems?.[field]).toBe(message);
    expect(reported(problems).filter(([key]) => key !== field)).toStrictEqual([]);
  });

  it.each<[string, Partial<DraftValues>]>([
    ["today", { restaurant: "aristide", date: TODAY }],
    ["a day open at the other restaurant only", { restaurant: "aristide", date: "2026-10-09" }],
    ["a takeaway day", { restaurant: "aristide", mode: "items" }],
  ])("accepts %s", (_, change) => {
    expect(draftProblems(intl, { ...DRAFT, ...change }, context)).toBeUndefined();
  });

  it("sends the restaurant, the day and the mode, once both are chosen", () => {
    expect(draftInput({ ...DRAFT, mode: "items" })).toStrictEqual({
      restaurant: "pedagogique",
      date: "2026-10-08",
      mode: "items",
    });
    expect(draftInput({ ...DRAFT, restaurant: null })).toBeNull();
    expect(draftInput({ ...DRAFT, date: "" })).toBeNull();
  });
});

describe("editServiceProblems of a published day", () => {
  const PUBLISHED = { date: "2026-10-08", booked: 0, draft: false };

  it("lets a filled day through", () => {
    expect(editServiceProblems(intl, VALID, PUBLISHED)).toBeUndefined();
  });

  it.each<[string, Partial<MenuFieldValues>, OpenDayField, string, string?]>([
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
      { cutoffDate: "2026-10-08" },
      "cutoffDate",
      "Choisissez un jour à 60 jours au plus du service.",
      "2026-12-10",
    ],
  ])("refuses %s", (_, change, field, message, date = "2026-10-08") => {
    const problems = editServiceProblems(intl, { ...VALID, ...change }, { ...PUBLISHED, date });
    expect(problems?.[field]).toBe(message);
    expect(reported(problems).filter(([key]) => key !== field)).toStrictEqual([]);
  });

  it.each<[string, Partial<MenuFieldValues>, string?]>([
    ["a cutoff already past", { cutoffDate: "2026-10-05", cutoffTime: "08:00" }, "2026-10-07"],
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
  ])("accepts %s", (_, change, date = "2026-10-08") => {
    expect(
      editServiceProblems(intl, { ...VALID, ...change }, { ...PUBLISHED, date }),
    ).toBeUndefined();
  });

  it("reports every field at once", () => {
    const problems = editServiceProblems(
      intl,
      { ...VALID, menu: "", capacity: null, cutoffTime: "" },
      PUBLISHED,
    );
    expect(reported(problems).map(([field]) => field)).toStrictEqual([
      "menu",
      "capacity",
      "cutoffTime",
    ]);
  });
});

describe("editServiceProblems of a draft", () => {
  const DRAFT_DAY = { date: "2026-10-08", booked: 0, draft: true };

  it.each<[string, Partial<MenuFieldValues>]>([
    ["an empty menu", { menu: "  " }],
    ["an empty capacity", { capacity: null }],
    ["no seat", { capacity: 0 }],
  ])("accepts %s", (_, change) => {
    expect(editServiceProblems(intl, { ...VALID, ...change }, DRAFT_DAY)).toBeUndefined();
  });

  it.each<[string, Partial<MenuFieldValues>, OpenDayField]>([
    ["a negative capacity", { capacity: -1 }, "capacity"],
    ["half a seat", { capacity: 2.5 }, "capacity"],
    ["501 seats", { capacity: 501 }, "capacity"],
    ["a menu of 601 characters", { menu: "a".repeat(601) }, "menu"],
    ["an empty price", { prices: { ...VALID.prices, staff: "" } }, "prices.staff"],
  ])("still refuses %s", (_, change, field) => {
    expect(editServiceProblems(intl, { ...VALID, ...change }, DRAFT_DAY)?.[field]).toBeDefined();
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
  const day = { date: "2026-10-08", booked: 12, draft: false };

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

describe("menuInput", () => {
  it("trims the texts, reads the prices and turns the cutoff into an instant", () => {
    expect(
      menuInput({
        ...VALID,
        menu: " Velouté\nTarte fine \n",
        theme: " Automne ",
        note: "  ",
        cutoffDate: "2026-10-07",
        cutoffTime: "18:30",
        prices: { student: "5", staff: "6,5", external: "10,00 €" },
      }),
    ).toStrictEqual({
      menu: "Velouté\nTarte fine",
      theme: "Automne",
      note: "",
      capacity: 30,
      closesAt: Date.parse("2026-10-07T16:30:00.000Z"),
      prices: { student: 500, staff: 650, external: 1000 },
    });
  });

  it("sends an empty capacity, which only a draft lets through, as no seat", () => {
    expect(menuInput({ ...VALID, capacity: null })?.capacity).toBe(0);
  });

  it.each<[string, Partial<MenuFieldValues>]>([
    ["no cutoff day", { cutoffDate: "" }],
    ["an unreadable time", { cutoffTime: "" }],
    ["an unreadable price", { prices: { ...VALID.prices, student: "?" } }],
  ])("has nothing to send with %s", (_, change) => {
    expect(menuInput({ ...VALID, ...change })).toBeNull();
  });
});

describe("a takeaway day", () => {
  const ITEMS_DAY = { theme: "", note: "", cutoffDate: "2026-10-08", cutoffTime: "10:00" };

  it("checks the texts and the cutoff", () => {
    expect(itemsDayProblems(intl, ITEMS_DAY, "2026-10-08")).toBeUndefined();
    expect(
      itemsDayProblems(
        intl,
        { ...ITEMS_DAY, theme: "x".repeat(201), cutoffDate: "2026-10-09" },
        "2026-10-08",
      ),
    ).toMatchObject({
      theme: "200 caractères au plus.",
      cutoffDate: "Choisissez le jour du service ou un jour qui le précède.",
    });
  });

  it("sends the texts and the cutoff", () => {
    expect(itemsDayInput({ ...ITEMS_DAY, theme: " Bento " })).toStrictEqual({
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
