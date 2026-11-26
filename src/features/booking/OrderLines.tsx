import { defineMessage } from "react-intl";

import { portionsState } from "@/domain/items";
import { emptyLine, groupLegend, type OrderLineValues } from "@/features/booking/order-rules";
import { itemLeftText } from "@/features/services/service-messages";
import type { PublicItem } from "@/features/services/services-query";
import { formatCents } from "@/intl/amounts";
import { intl } from "@/intl/intl";
import { Button } from "@/ui/button/Button";
import { withFieldGroup } from "@/ui/form/app-form";

import styles from "@/features/booking/OrderLines.module.css";

const quantityLabel = defineMessage<{ name: string; line: number }>({
  id: "order.form.quantity.label",
  defaultMessage: "{line, plural, =1 {Quantité : {name}} other {Quantité : {name}, choix #}}",
  description:
    "nom accessible du compteur de portions d'un plat ; {line} : rang de la ligne quand le plat en a plusieurs, avec d'autres choix",
});
const decrementLabel = defineMessage<{ name: string }>({
  id: "order.form.quantity.decrement",
  defaultMessage: "Retirer une portion : {name}",
  description: "bouton − du compteur de portions d'un plat",
});
const incrementLabel = defineMessage<{ name: string }>({
  id: "order.form.quantity.increment",
  defaultMessage: "Ajouter une portion : {name}",
  description: "bouton + du compteur de portions d'un plat",
});
const otherChoicesText = defineMessage({
  id: "order.form.line.other",
  defaultMessage: "Autres choix",
  description:
    "formulaire de commande : en tête d'une ligne de plus d'un plat, avec d'autres choix",
});
const addLineText = defineMessage({
  id: "order.form.line.add",
  defaultMessage: "Ajouter avec d'autres choix",
  description:
    "formulaire de commande : bouton qui ajoute une ligne d'un plat, pour des portions aux choix différents",
});
const addLineLabel = defineMessage<{ name: string }>({
  id: "order.form.line.add.label",
  defaultMessage: "Ajouter des {name} avec d'autres choix",
  description: "nom accessible du bouton « Ajouter avec d'autres choix » d'un plat",
});
const removeLineText = defineMessage({
  id: "order.form.line.remove",
  defaultMessage: "Retirer ces choix",
  description: "formulaire de commande : bouton qui retire une ligne de plus d'un plat",
});
const noneText = defineMessage({
  id: "order.form.choice.none",
  defaultMessage: "Aucun",
  description: "formulaire de commande : choix d'une option facultative qui ne prend rien",
});

const NO_LINES: OrderLineValues[] = [];

interface OrderLinesProps {
  /** The items of the day, in the order of its list. */
  items: readonly PublicItem[];
  /** Portions each item may take in this order: what is left, plus what the order changed already holds. */
  available: ReadonlyMap<string, number>;
}

const defaultProps: OrderLinesProps = { items: [], available: new Map() };

/**
 * One block per item: its name, price and portions left, then a quantity for each of its lines. Once a line holds
 * portions, the item's option groups open under it; « Ajouter avec d'autres choix » adds a line of the same item.
 * Bound to the field `lines` of the form.
 */
export const OrderLines = withFieldGroup({
  defaultValues: { lines: NO_LINES },
  props: defaultProps,
  render: ({ group, items, available }) => (
    // Every change of a line redraws the list: its options open with its first portion.
    <group.Subscribe selector={(state) => state.values.lines}>
      {(lines) => {
        return (
          <div className={styles["items"]}>
            {items.map((item) => {
              const own = lines.flatMap((line, index) =>
                line.itemId === item.id ? [{ line, index }] : [],
              );
              const max = available.get(item.id) ?? 0;
              const taken = own.reduce((sum, { line }) => sum + (line.quantity ?? 0), 0);
              const last = own.at(-1);
              const canAdd =
                item.optionGroups.length > 0 &&
                last !== undefined &&
                (last.line.quantity ?? 0) > 0 &&
                taken < max;
              return (
                <section
                  key={item.id}
                  className={styles["item"]}
                  data-sold-out={max <= 0 || undefined}
                  aria-label={item.name}
                >
                  <p className={styles["head"]}>
                    <span className={styles["name"]}>{item.name}</span>
                    <span className={styles["price"]}>{formatCents(item.price)}</span>
                  </p>
                  {max <= 0 ? (
                    <p className={styles["left"]} data-state="full">
                      {intl.formatMessage(itemLeftText, { left: 0 })}
                    </p>
                  ) : (
                    own.map(({ line, index }, rank) => (
                      <div key={line.key} className={styles["line"]}>
                        <div className={styles["row"]}>
                          {rank === 0 ? (
                            <p className={styles["left"]} data-state={portionsState(item.left)}>
                              {intl.formatMessage(itemLeftText, { left: Math.max(0, item.left) })}
                            </p>
                          ) : (
                            <p className={styles["other"]}>
                              {intl.formatMessage(otherChoicesText)}
                            </p>
                          )}
                          <group.AppField name={`lines[${index}].quantity`}>
                            {(field) => (
                              <field.NumberField
                                hideLabel
                                label={intl.formatMessage(quantityLabel, {
                                  name: item.name,
                                  line: rank + 1,
                                })}
                                decrementLabel={intl.formatMessage(decrementLabel, {
                                  name: item.name,
                                })}
                                incrementLabel={intl.formatMessage(incrementLabel, {
                                  name: item.name,
                                })}
                                max={Math.max(0, max - (taken - (line.quantity ?? 0)))}
                              />
                            )}
                          </group.AppField>
                        </div>
                        {(line.quantity ?? 0) > 0
                          ? item.optionGroups.map((optionGroup, groupIndex) => (
                              <group.AppField
                                key={optionGroup.id}
                                name={`lines[${index}].groups[${groupIndex}]`}
                              >
                                {(field) => (
                                  <field.ChoiceField
                                    legend={groupLegend(intl, optionGroup)}
                                    pick={optionGroup.max === 1 ? "one" : "several"}
                                    options={[
                                      ...(optionGroup.max === 1 && optionGroup.min === 0
                                        ? [{ value: "", label: intl.formatMessage(noneText) }]
                                        : []),
                                      ...optionGroup.choices.map((choice) => ({
                                        value: choice.id,
                                        label: choice.label,
                                      })),
                                    ]}
                                  />
                                )}
                              </group.AppField>
                            ))
                          : null}
                        {rank === 0 ? null : (
                          <Button
                            size="small"
                            variant="ghost"
                            className={styles["remove"]}
                            onClick={() => {
                              void group.removeFieldValue("lines", index);
                            }}
                          >
                            {intl.formatMessage(removeLineText)}
                          </Button>
                        )}
                      </div>
                    ))
                  )}
                  {canAdd ? (
                    <Button
                      size="small"
                      className={styles["add"]}
                      aria-label={intl.formatMessage(addLineLabel, { name: item.name })}
                      onClick={() => {
                        group.pushFieldValue("lines", {
                          ...emptyLine(item, crypto.randomUUID()),
                          quantity: 1,
                        });
                      }}
                    >
                      {intl.formatMessage(addLineText)}
                    </Button>
                  ) : null}
                </section>
              );
            })}
          </div>
        );
      }}
    </group.Subscribe>
  ),
});
