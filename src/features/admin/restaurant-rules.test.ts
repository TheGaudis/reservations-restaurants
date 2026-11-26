import { describe, expect, it } from "vitest";

import {
  restaurantInput,
  restaurantProblems,
  restaurantValues,
  type RestaurantValues,
} from "@/features/admin/restaurant-rules";
import { intl } from "@/intl/intl";

const VALID: RestaurantValues = {
  name: "Restaurant Pédagogique",
  description: "Un menu servi à table.",
  prices: { student: "4,95", staff: "6,10", external: "9,90" },
};

describe("restaurantProblems", () => {
  it("lets a filled restaurant through, an empty description included", () => {
    expect(restaurantProblems(intl, VALID)).toBeUndefined();
    expect(restaurantProblems(intl, { ...VALID, description: "" })).toBeUndefined();
  });

  it.each([
    ["an empty name", { name: "  " }, "name", "Indiquez le nom du restaurant."],
    ["a long name", { name: "n".repeat(61) }, "name", "60 caractères au plus."],
    [
      "a long description",
      { description: "d".repeat(301) },
      "description",
      "300 caractères au plus.",
    ],
    [
      "an unreadable price",
      { prices: { ...VALID.prices, staff: "six" } },
      "prices.staff",
      "Indiquez un prix en euros (ex. 4,95).",
    ],
    [
      "a price above 1 000 €",
      { prices: { ...VALID.prices, external: "1000,01" } },
      "prices.external",
      "Indiquez un prix de 1 000,00 € au plus.",
    ],
  ] as const)("refuses %s under its field", (_, change, field, message) => {
    expect(restaurantProblems(intl, { ...VALID, ...change })).toEqual(
      expect.objectContaining({ [field]: message }),
    );
  });
});

describe("restaurantInput", () => {
  it("trims the texts and sends the prices in cents", () => {
    expect(
      restaurantInput({
        name: " Le Pédagogique ",
        description: " Un menu. ",
        prices: { student: "5", staff: "6.5", external: "10,00 €" },
      }),
    ).toEqual({
      name: "Le Pédagogique",
      description: "Un menu.",
      defaultPrices: { student: 500, staff: 650, external: 1000 },
    });
  });

  it("sends nothing while a price cannot be read", () => {
    expect(restaurantInput({ ...VALID, prices: { ...VALID.prices, student: "" } })).toBeNull();
  });
});

it("starts from the restaurant, its prices as the fields show them", () => {
  expect(
    restaurantValues({
      slug: "aristide",
      name: "Aristide",
      description: "Selon les jours.",
      defaultPrices: { student: 495, staff: 610, external: 1000 },
      modes: ["menu", "items"],
    }),
  ).toEqual({
    name: "Aristide",
    description: "Selon les jours.",
    prices: { student: "4,95", staff: "6,10", external: "10,00" },
  });
});
