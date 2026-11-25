import { expect, it } from "vitest";

import { formatCents } from "@/intl/amounts";
import { formatLongDate, formatWeekLabel } from "@/intl/dates";

// Same strings in Chromium's ICU as in Node's, where the tables of `dates.test.ts` and `amounts.test.ts` run.
it("formats dates and amounts in Chromium as in Node", () => {
  expect(formatLongDate("2026-10-01")).toBe("jeudi 1er octobre 2026");
  expect(formatWeekLabel("2026-09-30")).toBe("28 sept. – 4 oct. 2026");
  expect(formatCents(495)).toBe("4,95 €");
});
