import { defineMessage } from "react-intl";

import { intl } from "@/intl/intl";

type ListMessage = { start: string; end: string };

const lastMessages = {
  conjunction: defineMessage<ListMessage>({
    id: "common.list.and",
    defaultMessage: "{start} et {end}",
    description:
      "fin d'une énumération (« entrée, plat et dessert ») ; {start} : les premiers éléments, séparés par des virgules ; {end} : le dernier",
  }),
  disjunction: defineMessage<ListMessage>({
    id: "common.list.or",
    defaultMessage: "{start} ou {end}",
    description:
      "fin d'une liste de choix (« riz, pâtes ou frites ») ; {start} : les premiers éléments, séparés par des virgules ; {end} : le dernier",
  }),
};

/**
 * « entrée, plat et dessert », or « riz, pâtes ou frites » as a `disjunction`. `Intl.ListFormat` has no Alsatian,
 * so the last word is a message.
 */
export function formatList(
  items: readonly string[],
  type: keyof typeof lastMessages = "conjunction",
): string {
  const end = items.at(-1);
  if (end === undefined) return "";
  if (items.length === 1) return end;
  return intl.formatMessage(lastMessages[type], { start: items.slice(0, -1).join(", "), end });
}
