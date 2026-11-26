// What the kitchen prepares on a takeaway day: for each option of an item, how many portions took each choice.

interface TallyOrder {
  status: "active" | "cancelled";
  lines: readonly {
    itemId: string;
    quantity: number;
    selections: readonly { groupId: string; choiceIds: readonly string[] }[];
  }[];
}

interface TallyItem {
  id: string;
  optionGroups: readonly {
    id: string;
    label: string;
    choices: readonly { id: string; label: string }[];
  }[];
}

export interface GroupTally {
  id: string;
  label: string;
  /** Every choice of the group, in its order, with the portions of the active orders that took it. */
  choices: { id: string; label: string; count: number }[];
}

/** The portions of the active orders that took each choice of each option group of `item`. */
export function choiceTallies(item: TallyItem, orders: readonly TallyOrder[]): GroupTally[] {
  const lines = orders
    .filter((order) => order.status === "active")
    .flatMap((order) => order.lines.filter((line) => line.itemId === item.id));
  return item.optionGroups.map((group) => ({
    id: group.id,
    label: group.label,
    choices: group.choices.map((choice) => ({
      id: choice.id,
      label: choice.label,
      count: lines.reduce((sum, line) => {
        const chosen = line.selections.find((selection) => selection.groupId === group.id);
        return chosen !== undefined && chosen.choiceIds.includes(choice.id)
          ? sum + line.quantity
          : sum;
      }, 0),
    })),
  }));
}
