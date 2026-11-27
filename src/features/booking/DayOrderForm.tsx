import { useId, useState, type ReactNode } from "react";
import { defineMessage, useIntl, type MessageDescriptor } from "react-intl";

import { orderTotal, portionPrices, portionsAvailable } from "@/domain/pricing";
import {
  choicesToMake,
  orderSummary,
  portionDefaults,
  portionKeys,
  portionsTaken,
  problemsShown,
  stockNote,
  waitsForChoice,
  type StockNote,
} from "@/features/booking/day-order";
import {
  nothingOrdered,
  observationLabel,
  observationPlaceholder,
  reportOrderRefusal,
  type OrderInput,
} from "@/features/booking/order-form";
import {
  emptyLine,
  groupLegend,
  orderLines,
  orderProblems,
  type OrderLineValues,
} from "@/features/booking/order-rules";
import { itemLeftText } from "@/features/services/service-messages";
import type { PublicItem } from "@/features/services/services-query";
import { formatCents } from "@/intl/amounts";
import { intl as appIntl } from "@/intl/intl";
import { Stepper } from "@/ui/button/Stepper";
import { useAppForm, withFieldGroup } from "@/ui/form/app-form";
import { setFormError } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/booking/DayOrderForm.module.css";

const decrementLabel = defineMessage<{ name: string }>({
  id: "order.day.portion.remove",
  defaultMessage: "Retirer une portion : {name}",
  description:
    "nom accessible du bouton − d'un plat dans la liste du jour, qui retire sa dernière portion",
});
const incrementLabel = defineMessage<{ name: string }>({
  id: "order.day.portion.add",
  defaultMessage: "Ajouter une portion : {name}",
  description: "nom accessible du bouton + d'un plat dans la liste du jour",
});
const portionRank = defineMessage<{ rank: number }>({
  id: "order.day.portion.rank",
  defaultMessage: "{rank, selectordinal, one {#re} other {#e}}",
  description:
    "rang d'une portion d'un plat, devant sa rangée de choix (« 1re », « 2e »), quand le plat en a plusieurs",
});
const portionLegend = defineMessage<{ legend: string; rank: number; several: "yes" | "no" }>({
  id: "order.day.portion.legend",
  defaultMessage:
    "{several, select, yes {{legend}, {rank, selectordinal, one {#re} other {#e}} portion} other {{legend}}}",
  description:
    "nom accessible des choix d'une portion (« Garniture, 1 au choix, 2e portion ») ; sans rang quand le plat n'a qu'une portion",
});
const noneText = defineMessage({
  id: "order.day.choice.none",
  defaultMessage: "Aucun",
  description: "pastille d'une option facultative à un seul choix, qui ne prend rien",
});
const toChooseText = defineMessage({
  id: "order.day.choice.pending",
  defaultMessage: "à choisir",
  description:
    "au bout de la rangée de choix d'une portion dont le choix obligatoire n'est pas fait ; discret, pas une erreur",
});
const allTakenText = defineMessage<{ taken: number }>({
  id: "order.day.stock.allTaken",
  defaultMessage:
    "{taken, plural, one {La dernière portion est dans votre commande} other {Les # dernières portions sont dans votre commande}}",
  description:
    "ligne de stock d'un plat quand la commande en cours en prend toutes les portions qu'elle peut ; le + est désactivé",
});
const overText = defineMessage<{ left: number; extra: number }>({
  id: "order.day.stock.over",
  defaultMessage:
    "{left, plural, =0 {Il n''en reste plus : retirez-{extra, plural, one {la} other {les}}.} one {Il n''en reste qu''une : retirez-en {extra, number}.} other {Il n''en reste que # : retirez-en {extra, number}.}}",
  description:
    "ligne de stock d'un plat dont il reste moins de portions que la commande en cours n'en prend, d'autres ayant commandé entre-temps",
});
const summaryTitle = defineMessage<{ changing: "yes" | "no" }>({
  id: "order.day.summary.title",
  defaultMessage: "{changing, select, yes {Votre commande modifiée} other {Votre commande}}",
  description:
    "petit titre du récapitulatif de la commande en cours, avant l'envoi, tel qu'elle se lira une fois envoyée",
});
const summaryLine = defineMessage<{ quantity: number; name: string }>({
  id: "order.day.summary.line",
  defaultMessage: "{quantity, number} × {name}",
  description: "une ligne du récapitulatif de la commande en cours (« 2 × Lasagnes »)",
});
const countTotal = defineMessage<{ count: number; total: string }>({
  id: "order.day.bar.total",
  defaultMessage:
    "{count, plural, =0 {Aucun plat choisi} one {# plat · {total}} other {# plats · {total}}}",
  description:
    "barre en bas de l'écran pendant une commande : nombre de portions et montant (« 4 plats · 19,00 € »)",
});
const toMakeText = defineMessage<{ count: number }>({
  id: "order.day.bar.toMake",
  defaultMessage: "{count, plural, one {# choix à faire} other {# choix à faire}}",
  description:
    "barre en bas de l'écran pendant une commande, à côté du montant : choix obligatoires pas encore faits",
});

const NO_LINES: OrderLineValues[] = [];
const NOTHING_SENT: ReadonlySet<string> = new Set();

interface PortionLinesProps {
  items: readonly PublicItem[];
  available: ReadonlyMap<string, number>;
}

const noProps: PortionLinesProps = { items: [], available: new Map() };

/** What the stock line of an item says, from `stockNote`: what its + can still add. */
function stockText(note: StockNote, available: number, taken: number): string {
  switch (note) {
    case "allTaken": {
      return appIntl.formatMessage(allTakenText, { taken });
    }
    case "over": {
      return appIntl.formatMessage(overText, { left: available, extra: taken - available });
    }
    default: {
      return appIntl.formatMessage(itemLeftText, { left: Math.max(0, available - taken) });
    }
  }
}

/**
 * The list of the day as a form: each item with − n +, which adds or takes away its last portion; under an item
 * with options, a row of choices per portion, which says « à choisir » while a required choice waits. Bound to the
 * field `lines` of the form.
 */
const PortionLines = withFieldGroup({
  defaultValues: { lines: NO_LINES },
  props: noProps,
  render: ({ group, items, available }) => (
    <group.Subscribe selector={(state) => state.values.lines}>
      {(lines) => (
        <ul className={styles["items"]}>
          {items.map((item) => {
            const own = lines.flatMap((line, index) =>
              line.itemId === item.id ? [{ line, index }] : [],
            );
            const max = available.get(item.id) ?? 0;
            const taken = portionsTaken(lines, item.id);
            const note = stockNote(max, taken);
            const last = own.at(-1);
            return (
              <li
                key={item.id}
                className={styles["item"]}
                data-sold-out={note === "soldOut" || undefined}
              >
                <div className={styles["row"]}>
                  <div className={styles["what"]}>
                    <p className={styles["head"]}>
                      <span className={styles["name"]}>{item.name}</span>
                      <span className={styles["price"]}>{formatCents(item.price)}</span>
                    </p>
                    <p className={styles["left"]} data-note={note}>
                      {stockText(note, max, taken)}
                    </p>
                  </div>
                  {note === "soldOut" ? null : (
                    <Stepper
                      value={taken}
                      label={item.name}
                      decrementLabel={appIntl.formatMessage(decrementLabel, { name: item.name })}
                      incrementLabel={appIntl.formatMessage(incrementLabel, { name: item.name })}
                      atMax={taken >= max}
                      onDecrement={() => {
                        if (last !== undefined) void group.removeFieldValue("lines", last.index);
                      }}
                      onIncrement={() => {
                        group.pushFieldValue("lines", {
                          ...emptyLine(item, crypto.randomUUID()),
                          quantity: 1,
                        });
                      }}
                    />
                  )}
                </div>
                {item.optionGroups.length === 0 || own.length === 0 ? null : (
                  <div className={styles["portions"]}>
                    {item.optionGroups.map((optionGroup) => (
                      <p key={optionGroup.id} className={styles["legend"]} aria-hidden="true">
                        {groupLegend(appIntl, optionGroup)}
                      </p>
                    ))}
                    <ol className={styles["list"]}>
                      {own.map(({ line, index }, rank) => (
                        <li key={line.key} className={styles["portion"]}>
                          {own.length === 1 ? null : (
                            <span className={styles["rank"]} aria-hidden="true">
                              {appIntl.formatMessage(portionRank, { rank: rank + 1 })}
                            </span>
                          )}
                          <div className={styles["choices"]}>
                            {item.optionGroups.map((optionGroup, groupIndex) => (
                              <group.AppField
                                key={optionGroup.id}
                                name={`lines[${index}].groups[${groupIndex}]`}
                              >
                                {(field) => (
                                  <field.ChipChoiceField
                                    hideLegend
                                    legend={appIntl.formatMessage(portionLegend, {
                                      legend: groupLegend(appIntl, optionGroup),
                                      rank: rank + 1,
                                      several: own.length === 1 ? "no" : "yes",
                                    })}
                                    pick={optionGroup.max === 1 ? "one" : "several"}
                                    hint={
                                      waitsForChoice(optionGroup, line.groups[groupIndex] ?? [])
                                        ? appIntl.formatMessage(toChooseText)
                                        : undefined
                                    }
                                    options={[
                                      ...(optionGroup.max === 1 && optionGroup.min === 0
                                        ? [{ value: "", label: appIntl.formatMessage(noneText) }]
                                        : []),
                                      ...optionGroup.choices.map((choice) => ({
                                        value: choice.id,
                                        label: choice.label,
                                      })),
                                    ]}
                                  />
                                )}
                              </group.AppField>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </group.Subscribe>
  ),
});

/** An order being changed: its lines with their prices and choices, and its remark. */
interface HeldOrder {
  lines: readonly {
    itemId: PublicItem["id"];
    quantity: number;
    unitPrice: number;
    selections: { groupId: string; choiceIds: string[] }[];
  }[];
  observation: string;
}

interface DayOrderFormProps {
  /** The items of the day with the portions they have left. */
  items: readonly PublicItem[];
  /** The order being changed; `null` for a new one. */
  held: HeldOrder | null;
  /** The button of the bar: « Commander », « Enregistrer ». */
  submitText: MessageDescriptor;
  /** Sends the order; throws the refusal of the backend. */
  onSubmit: (input: OrderInput) => Promise<unknown>;
  /** Under the bar while an order is changed: the way out without saving. */
  dismiss?: ReactNode;
}

/**
 * Ordering on the page of a takeaway day: its list is the form. Under it, once something is chosen, the order as it
 * will read once sent, then the remark; at the bottom of the screen while there is something to send, a bar with
 * the count, the amount, the choices still to make and the button. The amount shown is computed here; the backend
 * computes the one it stores.
 */
export function DayOrderForm({ items, held, submitText, onSubmit, dismiss }: DayOrderFormProps) {
  const intl = useIntl();
  const summaryId = useId();
  const available = portionsAvailable(items, held === null ? [] : held.lines);
  const prices = portionPrices(items, held === null ? [] : held.lines);
  // The portions there at the last send: a choice they wait for is an error, while one added since waits quietly.
  const [sent, setSent] = useState(NOTHING_SENT);
  const form = useAppForm({
    defaultValues: portionDefaults(items, held),
    validators: {
      onDynamic: ({ value, formApi }) =>
        problemsShown(
          orderProblems(intl, value, items, available),
          value,
          items,
          formApi.state.isSubmitting ? "all" : sent,
        ),
    },
    onSubmitInvalid: ({ value }) => {
      setSent(portionKeys(value));
    },
    onSubmit: async ({ value, formApi }) => {
      setSent(portionKeys(value));
      const lines = orderLines(value, items);
      if (lines.length === 0) {
        setFormError(formApi, intl.formatMessage(nothingOrdered));
        return;
      }
      try {
        await onSubmit({ lines, observation: value.observation.trim() });
      } catch (error) {
        reportOrderRefusal(intl, formApi, error, value, items, false);
      }
    },
  });
  return (
    <Form form={form} className={styles["form"]}>
      <PortionLines form={form} fields={{ lines: "lines" }} items={items} available={available} />
      <form.Subscribe selector={(state) => orderSummary(state.values, items, prices)}>
        {(summary) =>
          summary.length === 0 ? null : (
            <section className={styles["summary"]} aria-labelledby={summaryId}>
              <h2 id={summaryId} className={`kicker ${styles["summaryTitle"]}`}>
                {intl.formatMessage(summaryTitle, { changing: held === null ? "no" : "yes" })}
              </h2>
              <ul className={styles["lines"]}>
                {summary.map((line) => (
                  <li key={line.key} className={styles["line"]}>
                    <span className={styles["lineWhat"]}>
                      <span>
                        {intl.formatMessage(summaryLine, {
                          quantity: line.quantity,
                          name: line.name,
                        })}
                      </span>
                      {line.missing ? (
                        <span className={styles["pending"]}>
                          {intl.formatMessage(toChooseText)}
                        </span>
                      ) : line.choices.length === 0 ? null : (
                        <span className={styles["lineChoices"]}>
                          {intl.formatList(line.choices)}
                        </span>
                      )}
                    </span>
                    <span className={styles["amount"]}>{formatCents(line.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )
        }
      </form.Subscribe>
      <form.AppField name="observation">
        {(field) => (
          <field.TextField
            autoComplete="off"
            enterKeyHint="send"
            label={intl.formatMessage(observationLabel)}
            placeholder={intl.formatMessage(observationPlaceholder)}
          />
        )}
      </form.AppField>
      <form.Subscribe
        selector={(state) => {
          const lines = orderLines(state.values, items);
          return {
            count: lines.reduce((sum, line) => sum + line.quantity, 0),
            total: orderTotal(lines, prices),
            toMake: choicesToMake(state.values, items),
          };
        }}
      >
        {({ count, total, toMake }) => (
          <div className={styles["bar"]} data-stuck={count > 0 || held !== null || undefined}>
            <p className={styles["count"]} data-empty={count === 0 || undefined} aria-live="polite">
              <span>{intl.formatMessage(countTotal, { count, total: formatCents(total) })}</span>
              {toMake === 0 ? null : (
                <span className={styles["toMake"]}>
                  {intl.formatMessage(toMakeText, { count: toMake })}
                </span>
              )}
            </p>
            <form.SubmitButton>{intl.formatMessage(submitText)}</form.SubmitButton>
            <div className={styles["alert"]}>
              <form.FormAlert />
            </div>
          </div>
        )}
      </form.Subscribe>
      {dismiss === undefined ? null : <Actions>{dismiss}</Actions>}
    </Form>
  );
}
