import { describe, expect, it } from "vitest";

import { boundsOf, ruleOf, type OptionRule } from "@/domain/items";

describe("ruleOf", () => {
  it.each([
    [1, 1, "one"],
    [2, 3, "one"],
    [0, 1, "oneOptional"],
    [0, 2, "several"],
    [0, 5, "several"],
  ] as const)("reads min %i and max %i as %s", (min, max, rule) => {
    expect(ruleOf({ min, max })).toBe(rule);
  });
});

describe("boundsOf", () => {
  it.each<[OptionRule, number, { min: number; max: number }]>([
    ["one", 3, { min: 1, max: 1 }],
    ["oneOptional", 3, { min: 0, max: 1 }],
    ["several", 3, { min: 0, max: 3 }],
    ["several", 0, { min: 0, max: 1 }],
  ])("gives %s on %i choices the bounds %j", (rule, choices, bounds) => {
    expect(boundsOf(rule, choices)).toEqual(bounds);
  });
});
