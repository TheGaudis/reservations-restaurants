import { expect, it } from "vitest";

import { parisDate, parisHour, parisInstant } from "@/domain/paris";
import { TEST_NOW } from "@/test/clock";

// Instants written in UTC; the expected values are the date and hour in Paris (project node: TZ=Europe/Paris).
it.each([
  ["TEST_NOW, Monday 9:30 in Paris", TEST_NOW, "2026-10-05", 9],
  ["summer, 9:59:59 in Paris", Date.parse("2026-10-05T07:59:59.999Z"), "2026-10-05", 9],
  ["summer, 10:00 in Paris", Date.parse("2026-10-05T08:00:00.000Z"), "2026-10-05", 10],
  ["winter, 9:59:59 in Paris", Date.parse("2026-12-15T08:59:59.999Z"), "2026-12-15", 9],
  ["winter, 10:00 in Paris", Date.parse("2026-12-15T09:00:00.000Z"), "2026-12-15", 10],
  ["summer midnight, still Sunday", Date.parse("2026-10-04T21:59:59.999Z"), "2026-10-04", 23],
  ["summer midnight, Monday", Date.parse("2026-10-04T22:00:00.000Z"), "2026-10-05", 0],
  ["winter midnight, new year", Date.parse("2026-12-31T23:00:00.000Z"), "2027-01-01", 0],
  ["before the spring change (29 March)", Date.parse("2026-03-29T00:59:59.000Z"), "2026-03-29", 1],
  ["after the spring change (29 March)", Date.parse("2026-03-29T01:00:00.000Z"), "2026-03-29", 3],
  [
    "before the autumn change (25 October)",
    Date.parse("2026-10-25T00:59:59.000Z"),
    "2026-10-25",
    2,
  ],
  ["after the autumn change (25 October)", Date.parse("2026-10-25T01:00:00.000Z"), "2026-10-25", 2],
  [
    "New York evening is already tomorrow in Paris",
    Date.parse("2026-10-05T23:30:00.000Z"),
    "2026-10-06",
    1,
  ],
])("reads the Paris date and hour: %s", (_case, now, date, hour) => {
  expect(parisDate(now)).toBe(date);
  expect(parisHour(now)).toBe(hour);
});

it.each([
  ["summer, 10:00", "2026-10-05", 10, "2026-10-05T08:00:00.000Z"],
  ["winter, 10:00", "2026-12-15", 10, "2026-12-15T09:00:00.000Z"],
  ["midnight in summer", "2026-10-05", 0, "2026-10-04T22:00:00.000Z"],
  ["midnight on new year's day", "2027-01-01", 0, "2026-12-31T23:00:00.000Z"],
  ["10:00 on the day of the spring change", "2026-03-29", 10, "2026-03-29T08:00:00.000Z"],
  ["midnight before the spring change", "2026-03-29", 0, "2026-03-28T23:00:00.000Z"],
  ["10:00 on the day of the autumn change", "2026-10-25", 10, "2026-10-25T09:00:00.000Z"],
  ["midnight before the autumn change", "2026-10-25", 0, "2026-10-24T22:00:00.000Z"],
  ["23:00 after the autumn change", "2026-10-25", 23, "2026-10-25T22:00:00.000Z"],
])("finds the instant of a Paris hour: %s", (_case, date, hour, expected) => {
  const instant = parisInstant(date, hour);
  expect(new Date(instant).toISOString()).toBe(expected);
  expect(parisDate(instant)).toBe(date);
  expect(parisHour(instant)).toBe(hour);
});

it.each(["", "2026-10", "tomorrow"])("refuses %j as a date", (date) => {
  expect(() => parisInstant(date, 10)).toThrow("Invalid date");
});
