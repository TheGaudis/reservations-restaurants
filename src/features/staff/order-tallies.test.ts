import { expect, it } from "vitest";

import { choiceTallies } from "@/features/staff/order-tallies";

const lasagne = {
  id: "lasagne",
  optionGroups: [
    {
      id: "filling",
      label: "Garniture",
      choices: [
        { id: "fries", label: "Frites" },
        { id: "salad", label: "Salade" },
      ],
    },
  ],
};

const line = (itemId: string, quantity: number, choiceIds: string[]) => ({
  itemId,
  quantity,
  selections: choiceIds.length === 0 ? [] : [{ groupId: "filling", choiceIds }],
});

it.each([
  ["no order", [], [0, 0]],
  [
    "lines of several orders",
    [
      {
        status: "active" as const,
        lines: [line("lasagne", 2, ["fries"]), line("lasagne", 1, ["salad"])],
      },
      { status: "active" as const, lines: [line("lasagne", 3, ["fries"]), line("cookie", 4, [])] },
    ],
    [5, 1],
  ],
  [
    "a cancelled order left out",
    [
      { status: "cancelled" as const, lines: [line("lasagne", 2, ["fries"])] },
      { status: "active" as const, lines: [line("lasagne", 1, ["fries"])] },
    ],
    [1, 0],
  ],
  [
    "a line without a choice",
    [{ status: "active" as const, lines: [line("lasagne", 2, [])] }],
    [0, 0],
  ],
])("%s", (_, orders, counts) => {
  const [filling] = choiceTallies(lasagne, orders);
  expect(filling?.choices.map((choice) => choice.count)).toEqual(counts);
});
