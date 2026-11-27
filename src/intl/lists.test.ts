import { expect, it } from "vitest";

import { formatList } from "@/intl/lists";

it.each([
  [[], "conjunction", ""],
  [["entrée"], "conjunction", "entrée"],
  [["entrée", "plat"], "conjunction", "entrée et plat"],
  [["entrée", "plat", "dessert"], "conjunction", "entrée, plat et dessert"],
  [["riz", "pâtes"], "disjunction", "riz ou pâtes"],
  [["riz", "pâtes", "frites"], "disjunction", "riz, pâtes ou frites"],
] as const)("formatList(%j, %s) is %j", (items, type, expected) => {
  expect(formatList(items, type)).toBe(expected);
});
