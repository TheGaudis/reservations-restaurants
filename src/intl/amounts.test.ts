import { describe, expect, it } from "vitest";

import { formatCents, liveTotalText, seatsAndTotalText, seatsText } from "@/intl/amounts";

// No-break space before €, narrow no-break space between thousands.
const NBSP = "\u00a0";
const NNBSP = "\u202f";

describe("formatCents", () => {
  it.each([
    [1250, `12,50${NBSP}€`],
    [0, `0,00${NBSP}€`],
    [1600, `16,00${NBSP}€`],
    [99_999, `999,99${NBSP}€`],
    [50, `0,50${NBSP}€`],
    [495, `4,95${NBSP}€`],
    [610, `6,10${NBSP}€`],
    [5, `0,05${NBSP}€`],
  ])("%s → %s", (cents, expected) => {
    expect(formatCents(cents)).toBe(expected);
  });

  it.each([
    [100_000, `1${NNBSP}000,00${NBSP}€`],
    [123_450, `1${NNBSP}234,50${NBSP}€`],
  ])("separates thousands with U+202F beyond 999 €: %s → %s", (cents, expected) => {
    expect(formatCents(cents)).toBe(expected);
  });
});

describe("seats and totals", () => {
  it.each([
    [0, "0 couvert"],
    [1, "1 couvert"],
    [3, "3 couverts"],
  ])("%i → %s", (count, expected) => {
    expect(seatsText(count)).toBe(expected);
  });

  it.each([
    [3, 1600, `3 couverts — 16,00${NBSP}€`, `3 couverts · Total : 16,00${NBSP}€`],
    [1, 495, `1 couvert — 4,95${NBSP}€`, `1 couvert · Total : 4,95${NBSP}€`],
    [0, 0, `0 couvert — 0,00${NBSP}€`, `0 couvert · Total : 0,00${NBSP}€`],
    [4, null, "4 couverts", "4 couverts"],
  ])("%i seats for %s cents", (seats, total, line, live) => {
    expect(seatsAndTotalText(seats, total)).toBe(line);
    expect(liveTotalText(seats, total)).toBe(live);
  });
});
