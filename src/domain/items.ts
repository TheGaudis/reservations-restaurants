// Items of a takeaway day: the rules of their option groups as the staff choose them.

/**
 * How many choices of an option group an order takes, as the staff pick it: `one` exactly one (« Garniture »),
 * `oneOptional` none or one, `several` any of them. The server takes any `min` and `max`; these are the three the
 * forms offer.
 */
export type OptionRule = "one" | "oneOptional" | "several";

interface Bounds {
  min: number;
  max: number;
}

/** The rule a group's bounds read as. Bounds the forms do not write read as the nearest rule. */
export function ruleOf({ min, max }: Bounds): OptionRule {
  if (min >= 1) return "one";
  return max <= 1 ? "oneOptional" : "several";
}

/** The bounds a rule gives a group of `choices` choices. */
export function boundsOf(rule: OptionRule, choices: number): Bounds {
  switch (rule) {
    case "one": {
      return { min: 1, max: 1 };
    }
    case "oneOptional": {
      return { min: 0, max: 1 };
    }
    default: {
      return { min: 0, max: Math.max(1, choices) };
    }
  }
}

/** Below this many portions left, an item says so with stress. */
const FEW_PORTIONS = 3;

/** How an item's portions left read: `full` sold out, `almostFull` few left, `available` otherwise. */
export function portionsState(left: number): "available" | "almostFull" | "full" {
  if (left <= 0) return "full";
  return left <= FEW_PORTIONS ? "almostFull" : "available";
}
