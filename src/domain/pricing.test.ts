import { describe, expect, it } from "vitest";

import {
  menuTotal,
  orderTotal,
  parsePrice,
  portionsAvailable,
  portionPrices,
  priceInput,
  seatCount,
} from "@/domain/pricing";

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

describe("orderTotal", () => {
  const items = [
    { id: "lasagne", price: 450 },
    { id: "cookie", price: 150 },
  ];
  it.each([
    ["no line", [], [], 0],
    ["one line", [{ itemId: "lasagne", quantity: 2 }], [], 900],
    [
      "two lines of one item and another item",
      [
        { itemId: "lasagne", quantity: 1 },
        { itemId: "lasagne", quantity: 2 },
        { itemId: "cookie", quantity: 3 },
      ],
      [],
      1800,
    ],
    [
      "an item held at its old price",
      [{ itemId: "lasagne", quantity: 2 }],
      [{ itemId: "lasagne", quantity: 1, unitPrice: 400 }],
      800,
    ],
    ["an unknown item", [{ itemId: "removed", quantity: 2 }], [], 0],
  ])("%s", (_, lines, held, total) => {
    expect(orderTotal(lines, portionPrices(items, held))).toBe(total);
  });
});

describe("portionsAvailable", () => {
  it.each([
    ["what is left", [], { lasagne: 3, cookie: 0 }],
    [
      "plus what the order holds",
      [
        { itemId: "lasagne", quantity: 2 },
        { itemId: "lasagne", quantity: 1 },
        { itemId: "cookie", quantity: 1 },
      ],
      { lasagne: 6, cookie: 1 },
    ],
  ])("%s", (_, held, expected) => {
    const items = [
      { id: "lasagne", left: 3 },
      { id: "cookie", left: 0 },
    ];
    expect(Object.fromEntries(portionsAvailable(items, held))).toEqual(expected);
  });
});
