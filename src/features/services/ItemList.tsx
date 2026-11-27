import { defineMessage, useIntl } from "react-intl";

import { portionsState } from "@/domain/items";
import { itemLeftText } from "@/features/services/service-messages";
import type { PublicItem } from "@/features/services/services-query";
import { formatCents } from "@/intl/amounts";

import styles from "@/features/services/ItemList.module.css";

const optionText = defineMessage<{ label: string; choices: string }>({
  id: "items.option",
  defaultMessage: "{label} : {choices}",
  description: "une option d'un plat à emporter et ses choix (« Garniture : Frites ou Salade »)",
});

interface ItemListProps {
  items: readonly PublicItem[];
  /** `short`: a card of the agenda, names and prices; `full`: the service page, the options under each item. */
  detail: "short" | "full";
  /** The portions left of each item: not on a day that takes no order. */
  left?: boolean | undefined;
}

/** The items of a takeaway day, each with its price and the portions left, in words. */
export function ItemList({ items, detail, left = true }: ItemListProps) {
  const intl = useIntl();
  return (
    <ul className={styles["list"]} data-detail={detail}>
      {items.map((item) => (
        <li key={item.id} className={styles["item"]} data-sold-out={item.left <= 0 || undefined}>
          <p className={styles["what"]}>
            <span className={styles["name"]}>{item.name}</span>
            <span className={styles["price"]}>{formatCents(item.price)}</span>
          </p>
          {left ? (
            <p className={styles["left"]} data-state={portionsState(item.left)}>
              {intl.formatMessage(itemLeftText, { left: Math.max(0, item.left) })}
            </p>
          ) : null}
          {detail === "full"
            ? item.optionGroups.map((group) => (
                <p key={group.id} className={styles["options"]}>
                  {intl.formatMessage(optionText, {
                    label: group.label,
                    choices: intl.formatList(
                      group.choices.map((choice) => choice.label),
                      { type: group.max === 1 ? "disjunction" : "conjunction" },
                    ),
                  })}
                </p>
              ))
            : null}
        </li>
      ))}
    </ul>
  );
}
