import { describe, expect, it, vi } from "vitest";

import { formatCents, seatsText } from "@/intl/amounts";
import {
  formatDayLabel,
  formatDayMonth,
  formatLongDate,
  formatMonthLabel,
  formatNarrowWeekday,
  formatParisDayTime,
  formatShortDate,
  formatWeekLabel,
} from "@/intl/dates";
import type { Locale } from "@/intl/locale";

// This file's modules see a device that chose Alsatian; other files keep French.
vi.mock(import("@/intl/locale"), async (importOriginal) => {
  const activeLocale: Locale = "gsw";
  return { ...(await importOriginal()), activeLocale };
});

const NBSP = "\u00a0";

describe("dates in Alsatian", () => {
  it.each([
    ["2026-10-01", "Dunnerschdi, de 1. Oktower 2026"],
    ["2026-10-05", "Mändi, de 5. Oktower 2026"],
    ["2026-08-01", "Sàmschdi, de 1. Äugscht 2026"],
    ["2027-02-21", "Sunndi, de 21. Feebrüàr 2027"],
  ])("long date of %s → %s", (iso, expected) => {
    expect(formatLongDate(iso)).toBe(expected);
  });

  it.each([
    ["2026-12-01", "Zi. 1. Dez."],
    ["2026-10-09", "Fr. 9. Okt."],
  ])("short date of %s → %s", (iso, expected) => {
    expect(formatShortDate(iso)).toBe(expected);
  });

  it.each([
    ["2026-10-05", "5. – 11. Okt. 2026"],
    ["2026-09-30", "28. Sept. – 4. Okt. 2026"],
    ["2026-12-31", "28. Dez. 2026 – 3. Jän. 2027"],
  ])("week of %s → %s", (iso, expected) => {
    expect(formatWeekLabel(iso)).toBe(expected);
  });

  it("names the rest from messages", () => {
    expect(formatDayMonth("2027-01-01")).toBe("1. Jän.");
    expect(formatDayLabel("2026-12-03", false)).toBe("Dunnerschdi, de 3. Dezember");
    expect(formatMonthLabel("2026-03-31")).toBe("März 2026");
    expect(formatNarrowWeekday("2026-10-06")).toBe("Z");
    expect(formatParisDayTime(Date.parse("2026-11-26T09:00:00.000Z"))).toBe(
      "Dunnerschdi, de 26. Nowember um 10 Ühr 00",
    );
  });
});

describe("amounts in Alsatian", () => {
  it("formats euros as German does, and counts with German plurals", () => {
    expect(formatCents(123_450)).toBe(`1.234,50${NBSP}€`);
    expect([0, 1, 2].map(seatsText)).toStrictEqual(["0 Plätz", "1 Plàtz", "2 Plätz"]);
  });
});
