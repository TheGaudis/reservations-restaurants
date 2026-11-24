import { describe, expect, it } from "vitest";

import { formatEuros } from "@/intl/amounts";

// U+00A0 before €, written explicitly.
const NBSP = " ";

describe("formatEuros", () => {
  it.each([
    [12.5, `12,50${NBSP}€`],
    [0, `0,00${NBSP}€`],
    [16, `16,00${NBSP}€`],
    [999.99, `999,99${NBSP}€`],
    [0.5, `0,50${NBSP}€`],
    [4.95, `4,95${NBSP}€`],
    [6.1, `6,10${NBSP}€`],
    [120.45, `120,45${NBSP}€`],
  ])("%s → %s", (value, expected) => {
    expect(formatEuros(value)).toBe(expected);
  });

  it.each([
    [1000, `1 000,00${NBSP}€`],
    [1234.5, `1 234,50${NBSP}€`],
  ])("separates thousands with U+202F beyond 999 €: %s → %s", (value, expected) => {
    expect(formatEuros(value)).toBe(expected);
  });
});
