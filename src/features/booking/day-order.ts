// The order form of a takeaway day, drawn as its list: each item with − n +, one row of choices per portion. The
// lines sent stay those of `order-rules.ts` (`orderLines`, which merges the portions that took the same choices).

import { portionsState } from "@/domain/items";
import {
  lineKey,
  orderLines,
  type OrderLineValues,
  type OrderValues,
} from "@/features/booking/order-rules";
import type { PublicItem } from "@/features/services/services-query";

type ItemId = PublicItem["id"];

interface HeldLine {
  itemId: ItemId;
  quantity: number;
  selections: readonly { groupId: string; choiceIds: string[] }[];
}

/**
 * The form of an order: one line of one portion per portion held, in the order of the items, each with the choices
 * of its line; nothing for a new order.
 */
export function portionDefaults(
  items: readonly PublicItem[],
  held: { lines: readonly HeldLine[]; observation: string } | null,
): OrderValues {
  const lines = items.flatMap((item) => {
    const own = held === null ? [] : held.lines.filter((line) => line.itemId === item.id);
    return own.flatMap((line, lineIndex) =>
      Array.from({ length: line.quantity }, (_, portion) => ({
        key: `${item.id}-${String(lineIndex)}-${String(portion)}`,
        itemId: item.id,
        quantity: 1,
        groups: item.optionGroups.map(
          (group) => line.selections.find((chosen) => chosen.groupId === group.id)?.choiceIds ?? [],
        ),
      })),
    );
  });
  return { lines, observation: held === null ? "" : held.observation };
}

/** Portions of `itemId` in the lines. */
export function portionsTaken(lines: readonly OrderLineValues[], itemId: ItemId): number {
  return lines.reduce(
    (sum, line) => (line.itemId === itemId ? sum + (line.quantity ?? 0) : sum),
    0,
  );
}

/**
 * What the stock line of an item says while one orders, from the portions the order may hold (`available`: what
 * is left, plus what an order being changed holds) and those it takes: `soldOut`, none to take; `over`, more taken
 * than are left now (others ordered meanwhile); `allTaken`, the order holds every one it may, its + is off; `few`,
 * few more to take; `plenty`. The count shown is what the + can still add.
 */
export type StockNote = "soldOut" | "over" | "allTaken" | "few" | "plenty";

export function stockNote(available: number, taken: number): StockNote {
  if (available <= 0 && taken === 0) return "soldOut";
  if (taken > available) return "over";
  if (taken === available) return "allTaken";
  return portionsState(available - taken) === "almostFull" ? "few" : "plenty";
}

/** Whether a group of an item still waits for a choice in a portion: fewer taken than it requires. */
export function waitsForChoice(
  group: PublicItem["optionGroups"][number],
  chosen: readonly string[],
): boolean {
  return chosen.length < group.min;
}

/** How many choices the portions still wait for, a group of a portion counting one: « 1 choix à faire ». */
export function choicesToMake(values: OrderValues, items: readonly PublicItem[]): number {
  return values.lines.reduce((sum, line) => {
    if ((line.quantity ?? 0) <= 0) return sum;
    const item = items.find((candidate) => candidate.id === line.itemId);
    if (item === undefined) return sum;
    const waiting = item.optionGroups.filter((group, index) =>
      waitsForChoice(group, line.groups[index] ?? []),
    ).length;
    return sum + waiting;
  }, 0);
}

/** A line of the order as it will read once sent. */
export interface SummaryLine {
  key: string;
  name: string;
  quantity: number;
  /** Labels of the choices, in the item's order of groups and choices, as the order shows them once sent. */
  choices: string[];
  /** In cents. */
  amount: number;
  /** Its portions still wait for a choice. */
  missing: boolean;
}

/**
 * The order being built as it will read once sent: the lines `orderLines` sends, merged, with their names, choices
 * and amounts at `prices`.
 */
export function orderSummary(
  values: OrderValues,
  items: readonly PublicItem[],
  prices: ReadonlyMap<string, number>,
): SummaryLine[] {
  return orderLines(values, items).flatMap((line) => {
    const item = items.find((candidate) => candidate.id === line.itemId);
    if (item === undefined) return [];
    const choices = item.optionGroups.flatMap((group) => {
      const taken = line.selections.find((selection) => selection.groupId === group.id);
      return group.choices
        .filter((choice) => taken !== undefined && taken.choiceIds.includes(choice.id))
        .map((choice) => choice.label);
    });
    const missing = item.optionGroups.some((group) =>
      waitsForChoice(
        group,
        line.selections.find((selection) => selection.groupId === group.id)?.choiceIds ?? [],
      ),
    );
    return [
      {
        key: lineKey(line),
        name: item.name,
        quantity: line.quantity,
        choices,
        amount: line.quantity * (prices.get(item.id) ?? 0),
        missing,
      },
    ];
  });
}

/** The portions of the order, by key: those a send took, for `problemsShown`. */
export function portionKeys(values: OrderValues): ReadonlySet<string> {
  return new Set(values.lines.map((line) => line.key));
}

/**
 * The problems of the order form to show, from `orderProblems`: a required choice not yet made is marked quietly at
 * once (« à choisir ») and becomes an error only once one sends. So a portion that waits for a choice is an error
 * only if it was there at the last send (`sent`, its keys); one added since waits quietly for the next send. While
 * one sends, `"all"`: every portion counts.
 */
export function problemsShown(
  problems: { fields: Record<string, string> } | undefined,
  values: OrderValues,
  items: readonly PublicItem[],
  sent: ReadonlySet<string> | "all",
): { fields: Record<string, string> } | undefined {
  if (problems === undefined || sent === "all") return problems;
  const waiting = new Set(
    values.lines.flatMap((line, index) => {
      if (sent.has(line.key)) return [];
      const item = items.find((candidate) => candidate.id === line.itemId);
      if (item === undefined) return [];
      return item.optionGroups.flatMap((group, groupIndex) =>
        waitsForChoice(group, line.groups[groupIndex] ?? [])
          ? [`lines[${String(index)}].groups[${String(groupIndex)}]`]
          : [],
      );
    }),
  );
  const fields = Object.fromEntries(
    Object.entries(problems.fields).filter(([name]) => !waiting.has(name)),
  );
  return Object.keys(fields).length === 0 ? undefined : { fields };
}
