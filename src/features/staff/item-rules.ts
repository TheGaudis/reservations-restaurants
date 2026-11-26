import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

import { boundsOf, ruleOf, type OptionRule } from "@/domain/items";
import { parsePrice, priceInput } from "@/domain/pricing";
import type { StaffItem } from "@/features/staff/staff-service-query";
import { formatCents } from "@/intl/amounts";

// The limits of `items.add` and `items.update`: a value the form lets through is one the server accepts.
const NAME_MAX_LENGTH = 80;
const LABEL_MAX_LENGTH = 60;
export const STOCK_MAX = 500;
const PRICE_MAX = 100_000;

interface ChoiceValues {
  /** Kept from the item for a choice it had, so that the orders that hold it still find it. */
  id: string;
  label: string;
}

export interface GroupValues {
  id: string;
  label: string;
  rule: OptionRule;
  choices: ChoiceValues[];
}

/** What the form of an item holds. */
export interface ItemValues {
  name: string;
  /** In euros, as typed (« 4,50 »). */
  price: string;
  /** `null`: the field is empty. */
  stock: number | null;
  groups: GroupValues[];
}

/** A field of the form, the options by their path. */
export type ItemField =
  | "name"
  | "price"
  | "stock"
  | `groups[${number}].label`
  | `groups[${number}].choices[${number}].label`;

/** What `items.add` and `items.update` receive, the day or the item aside. */
export interface ItemInput {
  name: string;
  price: number;
  stock: number;
  optionGroups: {
    id: string;
    label: string;
    min: number;
    max: number;
    choices: { id: string; label: string }[];
  }[];
}

const nameRequired = defineMessage({
  id: "staff.item.name.required",
  defaultMessage: "Indiquez le nom du plat.",
  description: "formulaire d'un plat : nom vide",
});
const tooLong = defineMessage<{ max: number }>({
  id: "staff.item.tooLong",
  defaultMessage: "{max, number} caractères au plus.",
  description: "formulaire d'un plat : nom, option ou choix trop long",
});
const priceInvalid = defineMessage({
  id: "staff.item.price.invalid",
  defaultMessage: "Indiquez un prix en euros (ex. 4,50).",
  description: "formulaire d'un plat : prix vide ou illisible",
});
const priceTooHigh = defineMessage<{ max: string }>({
  id: "staff.item.price.tooHigh",
  defaultMessage: "Indiquez un prix de {max} au plus.",
  description: "formulaire d'un plat : prix au-dessus du maximum ; {max} : « 1 000,00 € »",
});
const stockRequired = defineMessage({
  id: "staff.item.stock.required",
  defaultMessage: "Indiquez la quantité préparée.",
  description: "formulaire d'un plat : quantité vide",
});
const stockTooHigh = defineMessage<{ max: number }>({
  id: "staff.item.stock.tooHigh",
  defaultMessage: "Indiquez {max, number} portions au plus.",
  description: "formulaire d'un plat : quantité au-dessus du maximum",
});
const stockBelowOrdered = defineMessage<{ ordered: number }>({
  id: "staff.item.stock.belowOrdered",
  defaultMessage:
    "Indiquez au moins {ordered, plural, one {# portion : elle est déjà commandée} other {# portions : elles sont déjà commandées}}.",
  description: "formulaire d'un plat : quantité inférieure aux portions déjà commandées",
});
const groupLabelRequired = defineMessage({
  id: "staff.item.group.label.required",
  defaultMessage: "Nommez l'option (ex. Garniture).",
  description: "formulaire d'un plat : option sans nom",
});
const choiceLabelRequired = defineMessage({
  id: "staff.item.choice.label.required",
  defaultMessage: "Nommez ce choix, ou retirez-le.",
  description: "formulaire d'un plat : choix d'une option laissé vide",
});

type Problems = Partial<Record<ItemField, string | undefined>>;

function lengthMessage(intl: IntlShape, text: string, max: number): string | undefined {
  return text.trim().length > max ? intl.formatMessage(tooLong, { max }) : undefined;
}

function labelMessage(intl: IntlShape, text: string, required: MessageDescriptor) {
  return text.trim() === ""
    ? intl.formatMessage(required)
    : lengthMessage(intl, text, LABEL_MAX_LENGTH);
}

/**
 * The message of each field the server would refuse, or `undefined` when the item can be sent. `ordered`: the
 * portions active orders hold, under which the stock cannot go.
 */
export function itemProblems(
  intl: IntlShape,
  value: ItemValues,
  ordered: number,
): Problems | undefined {
  const fields: Problems = {};
  fields.name =
    value.name.trim() === ""
      ? intl.formatMessage(nameRequired)
      : lengthMessage(intl, value.name, NAME_MAX_LENGTH);
  const price = parsePrice(value.price);
  if (price === null) fields.price = intl.formatMessage(priceInvalid);
  else if (price > PRICE_MAX) {
    fields.price = intl.formatMessage(priceTooHigh, { max: formatCents(PRICE_MAX) });
  }
  if (value.stock === null || !Number.isInteger(value.stock) || value.stock < 0) {
    fields.stock = intl.formatMessage(stockRequired);
  } else if (value.stock > STOCK_MAX) {
    fields.stock = intl.formatMessage(stockTooHigh, { max: STOCK_MAX });
  } else if (value.stock < ordered) {
    fields.stock = intl.formatMessage(stockBelowOrdered, { ordered });
  }
  value.groups.forEach((group, index) => {
    fields[`groups[${index}].label`] = labelMessage(intl, group.label, groupLabelRequired);
    group.choices.forEach((choice, at) => {
      fields[`groups[${index}].choices[${at}].label`] = labelMessage(
        intl,
        choice.label,
        choiceLabelRequired,
      );
    });
  });
  return Object.values(fields).every((message) => message === undefined) ? undefined : fields;
}

/** The item to send, texts trimmed and the rules as bounds; `null` while a field cannot be read. */
export function itemInput(value: ItemValues): ItemInput | null {
  const price = parsePrice(value.price);
  if (price === null || value.stock === null) return null;
  return {
    name: value.name.trim(),
    price,
    stock: value.stock,
    optionGroups: value.groups.map((group) => ({
      id: group.id,
      label: group.label.trim(),
      ...boundsOf(group.rule, group.choices.length),
      choices: group.choices.map((choice) => ({ id: choice.id, label: choice.label.trim() })),
    })),
  };
}

/** The form of an item as it stands; the form of a new item is empty. */
export function itemValues(item: StaffItem | null): ItemValues {
  if (item === null) return { name: "", price: "", stock: null, groups: [] };
  return {
    name: item.name,
    price: priceInput(item.price),
    stock: item.stock,
    groups: item.optionGroups.map((group) => ({
      id: group.id,
      label: group.label,
      rule: ruleOf(group),
      choices: group.choices.map((choice) => ({ id: choice.id, label: choice.label })),
    })),
  };
}

/** An id for a new option group or choice, unique within its item. Called from an event handler. */
export function newOptionId(): string {
  return crypto.randomUUID();
}

/** A new option group: one required choice among two to name. */
export function newGroup(): GroupValues {
  return {
    id: newOptionId(),
    label: "",
    rule: "one",
    choices: [
      { id: newOptionId(), label: "" },
      { id: newOptionId(), label: "" },
    ],
  };
}
