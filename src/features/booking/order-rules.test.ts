import { describe, expect, it } from "vitest";

import { portionsAvailable } from "@/domain/pricing";
import {
  canAddLine,
  groupLegend,
  orderDefaults,
  orderLines,
  orderProblems,
  type OrderLineValues,
} from "@/features/booking/order-rules";
import type { PublicItem } from "@/features/services/services-query";
import { intl } from "@/intl/intl";
import { FILLING, itemsService } from "@/test/services";

// Lasagne with a required filling and 3 left, a bowl sold out, a cookie with 20 left.
const items = itemsService().detail.items;
const [lasagne, bowl, cookie] = items;
if (lasagne === undefined || bowl === undefined || cookie === undefined) throw new Error("items");
const available = portionsAvailable(items);

function line(item: PublicItem, quantity: number | null, groups: string[][] = []): OrderLineValues {
  return { key: `${item.id}-${String(quantity)}`, itemId: item.id, quantity, groups };
}

describe("groupLegend", () => {
  it.each([
    ["one required", FILLING, "Garniture, 1 au choix"],
    ["one optional", { ...FILLING, min: 0 }, "Garniture, 1 au choix, facultatif"],
    ["any of them", { ...FILLING, min: 0, max: 2 }, "Garniture, au choix"],
    ["two required", { ...FILLING, min: 2, max: 2 }, "Garniture, 2 au choix"],
    [
      "a range",
      { ...FILLING, min: 1, max: 2, choices: [...FILLING.choices, { id: "rice", label: "Riz" }] },
      "Garniture, 1 à 2 au choix",
    ],
  ])("%s", (_, group, legend) => {
    expect(groupLegend(intl, group)).toBe(legend);
  });
});

describe("orderDefaults", () => {
  it("gives each item one empty line", () => {
    expect(orderDefaults(items, null)).toEqual({
      lines: [line(lasagne, null, [[]]), line(bowl, null), line(cookie, null)].map((empty) => ({
        ...empty,
        key: `${empty.itemId}-0`,
      })),
      observation: "",
    });
  });

  it("takes back the lines of an order, several of one item, in the order of the items", () => {
    const held = {
      lines: [
        { itemId: cookie.id, quantity: 2, selections: [] },
        {
          itemId: lasagne.id,
          quantity: 2,
          selections: [{ groupId: "filling", choiceIds: ["fries"] }],
        },
        {
          itemId: lasagne.id,
          quantity: 1,
          selections: [{ groupId: "filling", choiceIds: ["salad"] }],
        },
      ],
      observation: "Sans gluten",
    };
    const values = orderDefaults(items, held);
    expect(values.lines.map((one) => [one.itemId, one.quantity, one.groups])).toEqual([
      [lasagne.id, 2, [["fries"]]],
      [lasagne.id, 1, [["salad"]]],
      [bowl.id, null, []],
      [cookie.id, 2, []],
    ]);
    expect(new Set(values.lines.map((one) => one.key)).size).toBe(4);
    expect(values.observation).toBe("Sans gluten");
  });
});

it("sends the lines with portions and the groups with a choice", () => {
  const values = {
    lines: [
      line(lasagne, 2, [["fries"]]),
      line(lasagne, 0, [["salad"]]),
      line(bowl, null),
      line(cookie, 1),
    ],
    observation: "",
  };
  expect(orderLines(values, items)).toEqual([
    { itemId: lasagne.id, quantity: 2, selections: [{ groupId: "filling", choiceIds: ["fries"] }] },
    { itemId: cookie.id, quantity: 1, selections: [] },
  ]);
});

it("merges two lines of the same item with the same choices", () => {
  const values = {
    lines: [
      line(lasagne, 2, [["fries"]]),
      line(lasagne, 1, [["salad"]]),
      line(lasagne, 1, [["fries"]]),
    ],
    observation: "",
  };
  expect(orderLines(values, items).map((one) => [one.quantity, one.selections])).toEqual([
    [3, [{ groupId: "filling", choiceIds: ["fries"] }]],
    [1, [{ groupId: "filling", choiceIds: ["salad"] }]],
  ]);
});

describe("orderProblems", () => {
  it.each([
    ["nothing ordered", [line(lasagne, null, [[]])], "", undefined],
    ["a portion with its filling", [line(lasagne, 1, [["fries"]])], "", undefined],
    [
      "a portion without its filling",
      [line(lasagne, 1, [[]])],
      "",
      { "lines[0].groups[0]": "Faites un choix." },
    ],
    [
      "two fillings for a group of one",
      [line(lasagne, 1, [["fries", "salad"]])],
      "",
      { "lines[0].groups[0]": "Choisissez-en 1 au plus." },
    ],
    [
      "more portions of one item than left, over two lines",
      [line(lasagne, 2, [["fries"]]), line(lasagne, 2, [["salad"]])],
      "",
      {
        "lines[0].quantity": "3 portions au maximum (restantes ce jour-là).",
        "lines[1].quantity": "3 portions au maximum (restantes ce jour-là).",
      },
    ],
    [
      "a sold-out item",
      [line(bowl, 1)],
      "",
      { "lines[0].quantity": "Plus aucune portion disponible." },
    ],
    [
      "a remark too long",
      [line(cookie, 1)],
      "x".repeat(301),
      { observation: "300 caractères au plus." },
    ],
  ])("%s", (_, lines, observation, fields) => {
    const problems = orderProblems(intl, { lines, observation }, items, available);
    expect(problems).toEqual(fields === undefined ? undefined : { fields });
  });

  it("counts the portions an order being changed holds as available", () => {
    const held = portionsAvailable(items, [{ itemId: bowl.id, quantity: 2 }]);
    expect(orderProblems(intl, { lines: [line(bowl, 2)], observation: "" }, items, held)).toBe(
      undefined,
    );
  });
});

describe("canAddLine", () => {
  it.each([
    ["no line", lasagne, [], 3, false],
    ["a line without portion", lasagne, [line(lasagne, null, [[]])], 3, false],
    ["a portion without a choice yet", lasagne, [line(lasagne, 1, [[]])], 3, false],
    ["a portion with its choice", lasagne, [line(lasagne, 1, [["fries"]])], 3, true],
    [
      "a second line, still without a choice",
      lasagne,
      [line(lasagne, 1, [["fries"]]), line(lasagne, 1, [[]])],
      3,
      false,
    ],
    ["every portion taken", lasagne, [line(lasagne, 3, [["fries"]])], 3, false],
    ["an item without options", cookie, [line(cookie, 1)], 20, false],
  ] as const)("%s: %s", (_, item, own, max, expected) => {
    expect(canAddLine(item, own, max)).toBe(expected);
  });
});
