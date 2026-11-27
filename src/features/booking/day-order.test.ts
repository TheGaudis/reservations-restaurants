import { describe, expect, it } from "vitest";

import {
  choicesToMake,
  orderSummary,
  portionDefaults,
  portionKeys,
  problemsShown,
  stockNote,
} from "@/features/booking/day-order";
import type { OrderLineValues } from "@/features/booking/order-rules";
import type { PublicItem } from "@/features/services/services-query";
import { FILLING, itemsService } from "@/test/services";

// « Sans, au choix »: an optional group, which never waits for a choice.
const WITHOUT = {
  id: "without",
  label: "Sans",
  min: 0,
  max: 2,
  choices: [
    { id: "onion", label: "Oignons" },
    { id: "coriander", label: "Coriandre" },
  ],
};
const [lasagne, , cookie] = itemsService().detail.items;
if (lasagne === undefined || cookie === undefined) throw new Error("The takeaway day has no item");
const bowl: PublicItem = { ...cookie, name: "Bowl", price: 550, optionGroups: [WITHOUT] };
const items = [lasagne, bowl];
const prices = new Map([
  [lasagne.id, 450],
  [bowl.id, 550],
]);

function portion(key: string, item: PublicItem, groups: string[][]): OrderLineValues {
  return { key, itemId: item.id, quantity: 1, groups };
}

describe("portionDefaults", () => {
  it("is empty for a new order", () => {
    expect(portionDefaults(items, null)).toEqual({ lines: [], observation: "" });
  });

  it("gives each held portion a line of its own, with the choices of its line, in the order of the items", () => {
    const held = {
      lines: [
        { itemId: bowl.id, quantity: 1, selections: [] },
        {
          itemId: lasagne.id,
          quantity: 2,
          selections: [{ groupId: FILLING.id, choiceIds: ["fries"] }],
        },
        {
          itemId: lasagne.id,
          quantity: 1,
          selections: [{ groupId: FILLING.id, choiceIds: ["salad"] }],
        },
      ],
      observation: "Sans couverts",
    };
    const values = portionDefaults(items, held);
    expect(values.observation).toBe("Sans couverts");
    expect(values.lines.map((line) => [line.itemId, line.quantity, line.groups])).toEqual([
      [lasagne.id, 1, [["fries"]]],
      [lasagne.id, 1, [["fries"]]],
      [lasagne.id, 1, [["salad"]]],
      [bowl.id, 1, [[]]],
    ]);
    expect(new Set(values.lines.map((line) => line.key)).size).toBe(4);
  });
});

describe("stockNote", () => {
  it.each([
    [0, 0, "soldOut"],
    // Others ordered meanwhile: fewer are left than the order takes.
    [0, 1, "over"],
    [2, 3, "over"],
    [2, 2, "allTaken"],
    [5, 2, "few"],
    [12, 0, "plenty"],
  ] as const)("%i available, %i taken: %s", (available, taken, expected) => {
    expect(stockNote(available, taken)).toBe(expected);
  });
});

describe("choicesToMake", () => {
  it.each([
    ["nothing chosen", [], 0],
    ["a lasagne with its filling", [portion("a", lasagne, [["fries"]])], 0],
    ["a lasagne without", [portion("a", lasagne, [[]])], 1],
    [
      "two lasagne, one without",
      [portion("a", lasagne, [["fries"]]), portion("b", lasagne, [[]])],
      1,
    ],
    ["a bowl, whose group is optional", [portion("a", bowl, [[]])], 0],
    ["a line without portions", [{ ...portion("a", lasagne, [[]]), quantity: 0 }], 0],
  ] as const)("%s: %i", (_, lines, expected) => {
    expect(choicesToMake({ lines: [...lines], observation: "" }, items)).toBe(expected);
  });
});

describe("orderSummary", () => {
  it("reads the order as it will be sent: portions with the same choices merged, their amounts", () => {
    const lines = [
      portion("a", lasagne, [["fries"]]),
      portion("b", lasagne, [["salad"]]),
      portion("c", lasagne, [["fries"]]),
      portion("d", bowl, [["onion"]]),
    ];
    expect(
      orderSummary({ lines, observation: "" }, items, prices).map((line) => [
        line.quantity,
        line.name,
        line.choices,
        line.amount,
        line.missing,
      ]),
    ).toEqual([
      [2, "Lasagnes", ["Frites"], 900, false],
      [1, "Lasagnes", ["Salade"], 450, false],
      [1, "Bowl", ["Oignons"], 550, false],
    ]);
  });

  it("marks the portions that still wait for a choice", () => {
    const lines = [portion("a", lasagne, [[]]), portion("b", lasagne, [[]])];
    expect(orderSummary({ lines, observation: "" }, items, prices)).toMatchObject([
      { quantity: 2, choices: [], missing: true },
    ]);
  });
});

describe("problemsShown", () => {
  const required = "lines[0].groups[0]";
  const added = "lines[1].groups[0]";
  const problems = { fields: { [required]: "Faites un choix.", [added]: "Faites un choix." } };
  const lines = [portion("a", lasagne, [[]]), portion("b", lasagne, [[]])];

  it.each([
    ["before any send: nothing is an error yet", new Set<string>(), []],
    ["while one sends: every portion that waits", "all", [required, added]],
    ["after a refused send with both portions there: both", new Set(["a", "b"]), [required, added]],
    ["a portion added since the refused send waits quietly", new Set(["a"]), [required]],
  ] as const)("%s", (_, sent, expected) => {
    expect(
      Object.keys(problemsShown(problems, { lines, observation: "" }, items, sent)?.fields ?? {}),
    ).toEqual(expected);
  });

  it("keeps the problems that are not a choice to make", () => {
    const more = {
      fields: { "lines[1].quantity": "Plus que 1 portion.", observation: "Trop long." },
    };
    expect(problemsShown(more, { lines, observation: "" }, items, new Set())).toEqual(more);
  });

  it("names the portions a send took", () => {
    expect(portionKeys({ lines, observation: "" })).toEqual(new Set(["a", "b"]));
  });
});
