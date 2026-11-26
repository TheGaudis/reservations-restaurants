import { describe, expect, it } from "vitest";

import {
  itemInput,
  itemProblems,
  itemValues,
  type ItemField,
  type ItemValues,
} from "@/features/staff/item-rules";
import { intl } from "@/intl/intl";
import { staffItem } from "@/test/staff-services";

const VALID: ItemValues = {
  name: " Lasagnes ",
  price: "4,50",
  stock: 10,
  groups: [
    {
      id: "filling",
      label: " Garniture ",
      rule: "one",
      choices: [
        { id: "fries", label: "Frites" },
        { id: "salad", label: " Salade " },
      ],
    },
    {
      id: "extras",
      label: "Suppléments",
      rule: "several",
      choices: [{ id: "cheese", label: "Fromage" }],
    },
  ],
};

describe("itemProblems", () => {
  it("lets a valid item through", () => {
    expect(itemProblems(intl, VALID, 0)).toBeUndefined();
  });

  const group = (change: Partial<ItemValues["groups"][number]>) => [
    { ...VALID.groups[0]!, ...change },
  ];

  it.each<[string, Partial<ItemValues>, number, ItemField, string]>([
    ["an empty name", { name: "  " }, 0, "name", "Indiquez le nom du plat."],
    ["a long name", { name: "x".repeat(81) }, 0, "name", "80 caractères au plus."],
    ["an unreadable price", { price: "abc" }, 0, "price", "Indiquez un prix en euros (ex. 4,50)."],
    [
      "a price above 1 000 €",
      { price: "1000,01" },
      0,
      "price",
      "Indiquez un prix de 1\u202F000,00\u00A0€ au plus.",
    ],
    ["an empty stock", { stock: null }, 0, "stock", "Indiquez la quantité préparée."],
    ["a stock above 500", { stock: 501 }, 0, "stock", "Indiquez 500 portions au plus."],
    [
      "a stock below the portions ordered",
      { stock: 3 },
      4,
      "stock",
      "Indiquez au moins 4 portions : elles sont déjà commandées.",
    ],
    [
      "an option without a name",
      { groups: group({ label: " " }) },
      0,
      "groups[0].label",
      "Nommez l'option (ex. Garniture).",
    ],
    [
      "an empty choice",
      { groups: group({ choices: [{ id: "a", label: "" }] }) },
      0,
      "groups[0].choices[0].label",
      "Nommez ce choix, ou retirez-le.",
    ],
  ])("refuses %s", (_, change, ordered, field, message) => {
    expect(itemProblems(intl, { ...VALID, ...change }, ordered)?.[field]).toBe(message);
  });
});

describe("itemInput", () => {
  it("trims the texts, reads the price in cents and turns each rule into bounds", () => {
    expect(itemInput(VALID)).toEqual({
      name: "Lasagnes",
      price: 450,
      stock: 10,
      optionGroups: [
        {
          id: "filling",
          label: "Garniture",
          min: 1,
          max: 1,
          choices: [
            { id: "fries", label: "Frites" },
            { id: "salad", label: "Salade" },
          ],
        },
        {
          id: "extras",
          label: "Suppléments",
          min: 0,
          max: 1,
          choices: [{ id: "cheese", label: "Fromage" }],
        },
      ],
    });
  });

  it("is null while the price or the stock cannot be read", () => {
    expect(itemInput({ ...VALID, price: "" })).toBeNull();
    expect(itemInput({ ...VALID, stock: null })).toBeNull();
  });
});

describe("itemValues", () => {
  it("starts from the item, its price as the field shows it and each group's rule", () => {
    const item = staffItem("Bowl", {
      price: 550,
      stock: 8,
      ordered: 2,
      optionGroups: [
        {
          id: "sauce",
          label: "Sauce",
          min: 0,
          max: 2,
          choices: [
            { id: "a", label: "Soja" },
            { id: "b", label: "Sésame" },
          ],
        },
      ],
    });
    expect(itemValues(item)).toEqual({
      name: "Bowl",
      price: "5,50",
      stock: 8,
      groups: [
        {
          id: "sauce",
          label: "Sauce",
          rule: "several",
          choices: [
            { id: "a", label: "Soja" },
            { id: "b", label: "Sésame" },
          ],
        },
      ],
    });
  });
});
