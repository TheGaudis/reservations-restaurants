import { defineMessage, type IntlShape } from "react-intl";

import { OBSERVATION_MAX_LENGTH } from "@/features/booking/booking-rules";
import type { PublicItem } from "@/features/services/services-query";

type ItemId = PublicItem["id"];
type OptionGroup = PublicItem["optionGroups"][number];

/** What a line took of one option group of its item. */
interface Selection {
  groupId: string;
  choiceIds: string[];
}

/** A line of the order form. An emptied quantity holds `null` and counts as 0. */
export interface OrderLineValues {
  /** Stable key of the line in the list. */
  key: string;
  itemId: ItemId;
  quantity: number | null;
  /** The choices taken in each option group of the item, in the item's order of groups. */
  groups: string[][];
}

/** Values of the order form: lines in the order of the items, several lines of one item one after the other. */
export interface OrderValues {
  lines: OrderLineValues[];
  observation: string;
}

/** A line as `orders.order` takes it. */
export interface OrderLineInput {
  itemId: ItemId;
  quantity: number;
  selections: Selection[];
}

const linePortions = defineMessage<{ max: number }>({
  id: "order.form.quantity.max",
  defaultMessage:
    "{max, plural, =0 {Plus aucune portion disponible.} one {# portion au maximum (restante ce jour-là).} other {# portions au maximum (restantes ce jour-là).}}",
  description:
    "formulaire de commande : plus de portions d'un plat que ce qu'il en reste ; {max} : portions disponibles",
});
const choiceRequired = defineMessage({
  id: "order.form.choice.required",
  defaultMessage: "Faites un choix.",
  description: "formulaire de commande : aucun choix dans une option obligatoire d'un plat",
});
const choicesMin = defineMessage<{ min: number }>({
  id: "order.form.choice.min",
  defaultMessage: "Choisissez-en au moins {min, number}.",
  description: "formulaire de commande : trop peu de choix dans une option d'un plat",
});
const choicesMax = defineMessage<{ max: number }>({
  id: "order.form.choice.max",
  defaultMessage: "Choisissez-en {max, number} au plus.",
  description: "formulaire de commande : trop de choix dans une option d'un plat",
});
const observationTooLong = defineMessage<{ max: number }>({
  id: "order.form.observation.tooLong",
  defaultMessage: "{max, number} caractères au plus.",
  description: "formulaire de commande : remarque trop longue",
});
const legendText = defineMessage<{ label: string; rule: string; min: number; max: number }>({
  id: "order.form.group.legend",
  defaultMessage:
    "{rule, select, exact {{label}, {min, number} au choix} optionalOne {{label}, 1 au choix, facultatif} any {{label}, au choix} other {{label}, {min, number} à {max, number} au choix}}",
  description:
    "formulaire de commande : légende d'une option d'un plat (« Garniture, 1 au choix », « Sans, au choix »)",
});

/** « Garniture, 1 au choix », « Sans, au choix ». */
export function groupLegend(intl: IntlShape, group: OptionGroup): string {
  const rule =
    group.min === group.max
      ? "exact"
      : group.min === 0 && group.max === 1
        ? "optionalOne"
        : group.min === 0 && group.max >= group.choices.length
          ? "any"
          : "range";
  return intl.formatMessage(legendText, {
    label: group.label,
    rule,
    min: group.min,
    max: group.max,
  });
}

/** An empty line of `item`. `key` must be unique in the form. */
export function emptyLine(item: PublicItem, key: string): OrderLineValues {
  return { key, itemId: item.id, quantity: null, groups: item.optionGroups.map(() => []) };
}

/**
 * The form of an order: one line per item, or the lines `held` by the order being changed, in the order of the
 * items, with their choices.
 */
export function orderDefaults(
  items: readonly PublicItem[],
  held: {
    lines: readonly { itemId: ItemId; quantity: number; selections: Selection[] }[];
    observation: string;
  } | null,
): OrderValues {
  const lines = items.flatMap((item) => {
    const own = held === null ? [] : held.lines.filter((line) => line.itemId === item.id);
    if (own.length === 0) return [emptyLine(item, `${item.id}-0`)];
    return own.map((line, index) => ({
      key: `${item.id}-${String(index)}`,
      itemId: item.id,
      quantity: line.quantity,
      groups: item.optionGroups.map(
        (group) => line.selections.find((chosen) => chosen.groupId === group.id)?.choiceIds ?? [],
      ),
    }));
  });
  return { lines, observation: held === null ? "" : held.observation };
}

/**
 * Whether an item offers « Ajouter avec d'autres choix »: it has options, its last line holds portions and a first
 * choice (other choices mean nothing before it), and `max` leaves room for one portion more.
 */
export function canAddLine(
  item: PublicItem,
  own: readonly OrderLineValues[],
  max: number,
): boolean {
  const last = own.at(-1);
  const taken = own.reduce((sum, line) => sum + (line.quantity ?? 0), 0);
  return (
    item.optionGroups.length > 0 &&
    last !== undefined &&
    (last.quantity ?? 0) > 0 &&
    last.groups.some((choices) => choices.length > 0) &&
    taken < max
  );
}

/** What tells two lines apart: their item and their choices. */
export function lineKey(line: { itemId: string; selections: readonly Selection[] }): string {
  return JSON.stringify([line.itemId, line.selections]);
}

/**
 * The lines to send, in the order of the items: those with portions, each with the groups where something was
 * chosen. Two lines of the same item with the same choices become one.
 */
export function orderLines(values: OrderValues, items: readonly PublicItem[]): OrderLineInput[] {
  const merged = new Map<string, OrderLineInput>();
  const pairs = items.flatMap((item) =>
    values.lines.flatMap((candidate) =>
      candidate.itemId === item.id ? [{ item, line: candidate }] : [],
    ),
  );
  for (const { item, line } of pairs) {
    const quantity = line.quantity ?? 0;
    if (quantity <= 0) continue;
    const selections = item.optionGroups.flatMap((group, index) => {
      const choiceIds = line.groups[index] ?? [];
      return choiceIds.length === 0 ? [] : [{ groupId: group.id, choiceIds }];
    });
    const key = lineKey({ itemId: item.id, selections });
    const same = merged.get(key);
    merged.set(key, { itemId: item.id, quantity: quantity + (same?.quantity ?? 0), selections });
  }
  return [...merged.values()];
}

/**
 * Messages of the order form, for its `onDynamic` validator: the lines of an item that hold more portions than
 * `available` gives it, the option groups of a line with portions that take too few or too many choices, a remark
 * too long. The backend checks again.
 */
export function orderProblems(
  intl: IntlShape,
  values: OrderValues,
  items: readonly PublicItem[],
  available: ReadonlyMap<string, number>,
): { fields: Record<string, string> } | undefined {
  const fields: Record<string, string> = {};
  const wanted = new Map<string, number>();
  for (const line of values.lines) {
    wanted.set(line.itemId, (wanted.get(line.itemId) ?? 0) + (line.quantity ?? 0));
  }
  values.lines.forEach((line, index) => {
    const quantity = line.quantity ?? 0;
    if (quantity <= 0) return;
    const max = available.get(line.itemId) ?? 0;
    if ((wanted.get(line.itemId) ?? 0) > max) {
      fields[`lines[${String(index)}].quantity`] = intl.formatMessage(linePortions, { max });
    }
    const item = items.find((candidate) => candidate.id === line.itemId);
    item?.optionGroups.forEach((group, groupIndex) => {
      const count = (line.groups[groupIndex] ?? []).length;
      const message =
        count < group.min
          ? group.min === 1
            ? intl.formatMessage(choiceRequired)
            : intl.formatMessage(choicesMin, { min: group.min })
          : count > group.max
            ? intl.formatMessage(choicesMax, { max: group.max })
            : undefined;
      if (message !== undefined) {
        fields[`lines[${String(index)}].groups[${String(groupIndex)}]`] = message;
      }
    });
  });
  if (values.observation.trim().length > OBSERVATION_MAX_LENGTH) {
    fields["observation"] = intl.formatMessage(observationTooLong, {
      max: OBSERVATION_MAX_LENGTH,
    });
  }
  return Object.keys(fields).length === 0 ? undefined : { fields };
}
