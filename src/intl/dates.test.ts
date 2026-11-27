import { describe, expect, it } from "vitest";

import {
  formatDayLabel,
  formatDayMonth,
  formatLongDate,
  formatMonthLabel,
  formatParisDayTime,
  formatParisTime,
  formatPeriodLabel,
  formatShortDate,
  formatWeekLabel,
} from "@/intl/dates";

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

describe("formatShortDate", () => {
  it.each([
    ["2026-10-06", "mar. 6 oct."],
    ["2026-12-31", "jeu. 31 déc."],
    // « 1er » on the first day of a month, and only there.
    ["2026-12-01", "mar. 1er déc."],
    ["2027-01-21", "jeu. 21 janv."],
  ])("%s → %s", (iso, expected) => {
    expect(formatShortDate(iso)).toBe(expected);
  });
});

describe("formatDayMonth", () => {
  it.each([
    ["2026-12-07", "7 déc."],
    ["2027-01-01", "1er janv."],
    ["2026-10-11", "11 oct."],
    ["2026-10-31", "31 oct."],
  ])("%s → %s", (iso, expected) => {
    expect(formatDayMonth(iso)).toBe(expected);
  });
});

const NBSP = "\u00a0";

describe("formatParisDayTime", () => {
  it.each([
    // Winter time: Paris is one hour ahead of UTC.
    ["2026-11-26T09:00:00.000Z", `jeudi 26 novembre à 10${NBSP}h${NBSP}00`],
    // Summer time: two hours ahead.
    ["2026-10-06T08:00:00.000Z", `mardi 6 octobre à 10${NBSP}h${NBSP}00`],
    ["2026-10-06T07:05:00.000Z", `mardi 6 octobre à 9${NBSP}h${NBSP}05`],
    // The Paris day, not the UTC one.
    ["2026-09-30T22:30:00.000Z", `jeudi 1er octobre à 0${NBSP}h${NBSP}30`],
    ["2026-12-31T23:00:00.000Z", `vendredi 1er janvier à 0${NBSP}h${NBSP}00`],
    ["2026-10-06T21:59:00.000Z", `mardi 6 octobre à 23${NBSP}h${NBSP}59`],
  ])("%s → %s", (instant, expected) => {
    expect(formatParisDayTime(Date.parse(instant))).toBe(expected);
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
    // The first of a month is « 1er », where the week starts and where it ends.
    ["2027-02-03", "1er – 7 févr. 2027"],
    ["2026-10-28", "26 oct. – 1er nov. 2026"],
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

describe("formatDayLabel", () => {
  it.each([
    ["2026-12-03", false, "jeudi 3 décembre"],
    ["2026-12-01", false, "mardi 1er décembre"],
    ["2931-03-06", true, "mardi 6 mars 2931"],
  ])("%s, year %s → %s", (iso, withYear, expected) => {
    expect(formatDayLabel(iso, withYear)).toBe(expected);
  });
});

describe("formatParisTime", () => {
  it.each([
    ["2026-11-26T09:00:00.000Z", `10${NBSP}h${NBSP}00`],
    ["2026-10-06T07:05:00.000Z", `9${NBSP}h${NBSP}05`],
    ["2026-10-06T21:59:00.000Z", `23${NBSP}h${NBSP}59`],
  ])("%s → %s", (instant, expected) => {
    expect(formatParisTime(Date.parse(instant))).toBe(expected);
  });
});
