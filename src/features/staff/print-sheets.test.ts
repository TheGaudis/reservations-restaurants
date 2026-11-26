import { expect, it } from "vitest";

import { diningRoomRows, kitchenObservations } from "@/features/staff/print-sheets";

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
