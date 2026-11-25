import { describe, expect, it } from "vitest";

import { formatLongDate, formatMonthLabel, formatPeriodLabel, formatWeekLabel } from "@/intl/dates";

describe("formatLongDate", () => {
  it.each([
    ["2026-10-05", "lundi 5 octobre 2026"],
    // « 1er » on the first day of a month, and only there.
    ["2026-10-01", "jeudi 1er octobre 2026"],
    ["2026-08-01", "samedi 1er août 2026"],
    ["2027-01-01", "vendredi 1er janvier 2027"],
    ["2026-10-02", "vendredi 2 octobre 2026"],
    ["2026-10-21", "mercredi 21 octobre 2026"],
    ["2026-10-31", "samedi 31 octobre 2026"],
    // Daylight saving changes in Paris.
    ["2026-03-29", "dimanche 29 mars 2026"],
    ["2026-10-25", "dimanche 25 octobre 2026"],
  ])("%s → %s", (iso, expected) => {
    expect(formatLongDate(iso)).toBe(expected);
  });
});

describe("formatWeekLabel", () => {
  it.each([
    // Any day of the week gives the label of its Monday-to-Sunday week.
    ["2026-10-05", "5 – 11 oct. 2026"],
    ["2026-10-11", "5 – 11 oct. 2026"],
    ["2026-09-30", "28 sept. – 4 oct. 2026"],
    ["2026-12-31", "28 déc. 2026 – 3 janv. 2027"],
    ["2026-03-29", "23 – 29 mars 2026"],
  ])("week of %s → %s", (iso, expected) => {
    expect(formatWeekLabel(iso)).toBe(expected);
  });
});

describe("formatMonthLabel", () => {
  it.each([
    ["2026-10-31", "Octobre 2026"],
    ["2026-08-01", "Août 2026"],
    ["2027-01-31", "Janvier 2027"],
  ])("month of %s → %s", (iso, expected) => {
    expect(formatMonthLabel(iso)).toBe(expected);
  });
});

describe("formatPeriodLabel", () => {
  it.each([
    ["semaine", "2026-09-30", "28 sept. – 4 oct. 2026"],
    ["mois", "2026-09-30", "Septembre 2026"],
  ] as const)("%s of %s → %s", (view, iso, expected) => {
    expect(formatPeriodLabel(view, iso)).toBe(expected);
  });
});
