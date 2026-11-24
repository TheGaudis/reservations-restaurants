import { describe, expect, it } from "vitest";

import { cutoffInstant, cutoffParts, cutoffProblem, DEFAULT_CUTOFF_TIME } from "@/domain/cutoff";

describe("default cutoff", () => {
  it.each([
    ["2026-01-15", "2026-01-15T09:00:00.000Z"],
    ["2026-03-28", "2026-03-28T09:00:00.000Z"],
    // Clocks go forward at 2:00 that night: 10:00 is already summer time.
    ["2026-03-29", "2026-03-29T08:00:00.000Z"],
    ["2026-10-05", "2026-10-05T08:00:00.000Z"],
    ["2026-10-24", "2026-10-24T08:00:00.000Z"],
    // Clocks go back at 3:00 that night: 10:00 is already winter time.
    ["2026-10-25", "2026-10-25T09:00:00.000Z"],
  ])("of %s is 10:00 in Paris, %s", (date, instant) => {
    expect(cutoffInstant(date, DEFAULT_CUTOFF_TIME)).toBe(Date.parse(instant));
  });
});

describe("cutoffInstant and cutoffParts", () => {
  it.each([
    ["2026-10-05", "10:00", "2026-10-05T08:00:00.000Z"],
    ["2026-10-04", "18:30", "2026-10-04T16:30:00.000Z"],
    ["2026-10-05", "00:00", "2026-10-04T22:00:00.000Z"],
    ["2026-12-31", "23:59", "2026-12-31T22:59:00.000Z"],
    ["2026-03-29", "09:05", "2026-03-29T07:05:00.000Z"],
    ["2026-10-25", "09:05", "2026-10-25T08:05:00.000Z"],
  ])("%s at %s in Paris is %s, and back", (day, time, instant) => {
    expect(cutoffInstant(day, time)).toBe(Date.parse(instant));
    expect(cutoffParts(Date.parse(instant))).toStrictEqual({ day, time });
  });

  it.each(["", "10", "10h00", "24:00", "09:60", "9:00", "10:00:00"])(
    "« %s » is not a time of day",
    (time) => {
      expect(cutoffInstant("2026-10-05", time)).toBeNull();
    },
  );
});

describe("cutoffProblem", () => {
  it.each([
    ["2026-10-08", "2026-10-08", "10:00", null],
    ["2026-10-08", "2026-10-08", "23:59", null],
    ["2026-10-08", "2026-10-07", "18:00", null],
    ["2026-10-08", "2026-10-09", "00:00", "afterDay"],
    ["2026-10-08", "2026-10-09", "10:00", "afterDay"],
    // 60 days before the end of 8 October is the start of 10 August.
    ["2026-10-08", "2026-08-10", "00:00", null],
    ["2026-10-08", "2026-08-09", "23:59", "tooEarly"],
    ["2026-10-08", "2026-06-01", "10:00", "tooEarly"],
  ] as const)("service on %s, cutoff on %s at %s: %s", (date, day, time, problem) => {
    const closesAt = cutoffInstant(day, time);
    if (closesAt === null) throw new Error("not a time of day");
    expect(cutoffProblem(date, closesAt)).toBe(problem);
  });
});
