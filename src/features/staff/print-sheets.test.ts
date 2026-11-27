import { expect, it } from "vitest";

import {
  amountDue,
  diningRoomRows,
  itemSales,
  kitchenObservations,
} from "@/features/staff/print-sheets";

const booking = (
  name: string | null,
  observation = "",
  status: "active" | "cancelled" = "active",
) => ({
  name,
  observation,
  status,
});

it.each([
  [
    "by name, accents and case aside",
    ["zoé", "Émile", "Alex", "Bruno"],
    ["Alex", "Bruno", "Émile", "zoé"],
  ],
  ["removed accounts last", [null, "Zoé", "Alex"], ["Alex", "Zoé", null]],
  ["nobody", [], []],
] as const)("lists the dining room %s", (_, names, expected) => {
  expect(diningRoomRows(names.map((name) => booking(name))).map((row) => row.name)).toStrictEqual(
    expected,
  );
});

it("leaves the cancelled bookings out", () => {
  expect(
    diningRoomRows([booking("Alex"), booking("Bruno", "", "cancelled")]).map((row) => row.name),
  ).toStrictEqual(["Alex"]);
});

it("gathers the observations of the active bookings for the kitchen", () => {
  expect(
    kitchenObservations([
      booking("Zoé", "Sans gluten"),
      booking("Alex"),
      booking("Bruno", "Allergie aux noix", "cancelled"),
      booking("Émile", "Végétarien"),
    ]).map((row) => [row.name, row.observation]),
  ).toStrictEqual([
    ["Émile", "Végétarien"],
    ["Zoé", "Sans gluten"],
  ]);
});

it.each([
  ["nothing", [], 0],
  ["the amounts of its rows", [{ total: 990 }, { total: 0 }, { total: 495 }], 1485],
] as const)("adds up %s", (_, rows, expected) => {
  expect(amountDue(rows)).toBe(expected);
});

it("counts the portions of an item and their amount at the price each order paid", () => {
  const orders = [
    {
      lines: [
        { itemId: "lasagne", quantity: 2, unitPrice: 450 },
        { itemId: "cookie", quantity: 1, unitPrice: 150 },
      ],
    },
    { lines: [{ itemId: "lasagne", quantity: 1, unitPrice: 400 }] },
  ];
  expect(itemSales("lasagne", orders)).toStrictEqual({ portions: 3, amount: 1300 });
  expect(itemSales("bowl", orders)).toStrictEqual({ portions: 0, amount: 0 });
});
