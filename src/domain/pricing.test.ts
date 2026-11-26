import { describe, expect, it } from "vitest";

import { menuTotal, parsePrice, priceInput, seatCount } from "@/domain/pricing";

const PRICES = { student: 495, staff: 610, external: 990 };

it.each([
  [{ students: 0, staff: 0, externals: 0 }, 0, 0],
  [{ students: 1, staff: 0, externals: 0 }, 1, 495],
  [{ students: 2, staff: 1, externals: 0 }, 3, 1600],
  [{ students: 0, staff: 0, externals: 2 }, 2, 1980],
  [{ students: 3, staff: 2, externals: 1 }, 6, 3695],
])("%o is %i seats for %i cents", (guests, seats, total) => {
  expect(seatCount(guests)).toBe(seats);
  expect(menuTotal(guests, PRICES)).toBe(total);
});

describe("parsePrice", () => {
  it.each([
    ["4,95", 495],
    ["4.95", 495],
    ["4,9", 490],
    ["5", 500],
    ["0", 0],
    [" 12,50 € ", 1250],
    ["1 000", 100_000],
    ["", null],
    ["4,955", null],
    ["-1", null],
    ["quatre", null],
    ["4,", null],
  ])("« %s » → %s", (text, cents) => {
    expect(parsePrice(text)).toBe(cents);
  });
});

describe("priceInput", () => {
  it.each([
    [495, "4,95"],
    [500, "5,00"],
    [5, "0,05"],
    [0, "0,00"],
  ])("%s → « %s »", (cents, text) => {
    expect(priceInput(cents)).toBe(text);
  });
});
