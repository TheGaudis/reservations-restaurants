import { defineMessage, FormattedMessage, useIntl, type MessageDescriptor } from "react-intl";

import type { OptionRule } from "@/domain/items";
import { itemRefusalField, itemRefusalText, type ItemRefusal } from "@/features/staff/item-errors";
import {
  itemInput,
  itemProblems,
  newGroup,
  newOptionId,
  STOCK_MAX,
  type ItemInput,
  type ItemValues,
} from "@/features/staff/item-rules";
import { Button } from "@/ui/button/Button";
import { IconButton } from "@/ui/button/IconButton";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";
import { CloseIcon } from "@/ui/icons";

import styles from "@/features/staff/ItemForm.module.css";

const namePlaceholder = defineMessage({
  id: "staff.item.name.placeholder",
  defaultMessage: "Ex. lasagnes maison",
  description: "formulaire d'un plat : exemple de nom",
});
const stockDecrement = defineMessage({
  id: "staff.item.stock.decrement",
  defaultMessage: "Diminuer la quantité",
  description: "formulaire d'un plat : nom du bouton − de la quantité",
});
const stockIncrement = defineMessage({
  id: "staff.item.stock.increment",
  defaultMessage: "Augmenter la quantité",
  description: "formulaire d'un plat : nom du bouton + de la quantité",
});
const orderedHelp = defineMessage<{ ordered: number }>({
  id: "staff.item.stock.help",
  defaultMessage:
    "{ordered, plural, one {# portion déjà commandée} other {# portions déjà commandées}}.",
  description: "formulaire d'un plat : aide sous la quantité quand des portions sont commandées",
});
const groupLabelPlaceholder = defineMessage({
  id: "staff.item.group.label.placeholder",
  defaultMessage: "Ex. Garniture",
  description: "formulaire d'un plat : exemple de nom d'option",
});
const groupLegend = defineMessage<{ index: number }>({
  id: "staff.item.group.legend",
  defaultMessage: "Option {index, number}",
  description: "formulaire d'un plat : titre du bloc d'une option (« Option 1 »)",
});
const choiceLabel = defineMessage<{ index: number }>({
  id: "staff.item.choice.label",
  defaultMessage: "Choix {index, number}",
  description: "formulaire d'un plat : libellé d'un choix d'une option (« Choix 2 »)",
});
const removeChoice = defineMessage<{ index: number }>({
  id: "staff.item.choice.remove",
  defaultMessage: "Retirer le choix {index, number}",
  description: "formulaire d'un plat : nom du bouton qui retire un choix d'une option",
});
const ruleOne = defineMessage({
  id: "staff.item.rule.one",
  defaultMessage: "Obligatoire",
  description: "formulaire d'un plat : règle d'une option, exactement un choix",
});
const ruleOneOptional = defineMessage({
  id: "staff.item.rule.oneOptional",
  defaultMessage: "Facultatif",
  description: "formulaire d'un plat : règle d'une option, aucun ou un choix",
});
const ruleSeveral = defineMessage({
  id: "staff.item.rule.several",
  defaultMessage: "Plusieurs",
  description: "formulaire d'un plat : règle d'une option, autant de choix que l'on veut",
});

const RULES: readonly { value: OptionRule; label: MessageDescriptor }[] = [
  { value: "one", label: ruleOne },
  { value: "oneOptional", label: ruleOneOptional },
  { value: "several", label: ruleSeveral },
];

interface ItemFormProps {
  /** The item as it stands, or an empty one. */
  initial: ItemValues;
  /** Portions active orders hold: the stock cannot go below. */
  ordered: number;
  submitLabel: string;
  /** Saves the item; resolves to the refusal, or to `null` once saved. */
  onSubmit: (item: ItemInput) => Promise<ItemRefusal | null>;
}

/**
 * An item of a takeaway day: its name, its price, the portions on offer, and its options, each a name, a rule and
 * its choices. Options change nothing to the price.
 */
export function ItemForm({ initial, ordered, submitLabel, onSubmit }: ItemFormProps) {
  const intl = useIntl();
  const form = useAppForm({
    defaultValues: initial,
    validators: {
      onDynamic: ({ value }) => {
        const fields = itemProblems(intl, value, ordered);
        return fields === undefined ? undefined : { fields };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const item = itemInput(value);
      if (item === null) return;
      const refusal = await onSubmit(item);
      if (refusal === null) return;
      const field = itemRefusalField(refusal);
      const message = itemRefusalText(intl, refusal);
      if (field === null) setFormError(formApi, message);
      else setServerErrors(formApi, { [field]: message });
    },
  });
  return (
    <Form form={form} className={styles["form"]}>
      <form.AppField name="name">
        {(field) => (
          <field.TextField
            autoComplete="off"
            enterKeyHint="next"
            placeholder={intl.formatMessage(namePlaceholder)}
            label={
              <FormattedMessage
                id="staff.item.name.label"
                defaultMessage="Nom du plat"
                description="formulaire d'un plat : libellé du nom"
              />
            }
          />
        )}
      </form.AppField>
      <div className={styles["pair"]}>
        <form.AppField name="price">
          {(field) => (
            <field.PriceField
              enterKeyHint="next"
              label={
                <FormattedMessage
                  id="staff.item.price.label"
                  defaultMessage="Prix d'une portion"
                  description="formulaire d'un plat : libellé du prix, le même pour tous"
                />
              }
            />
          )}
        </form.AppField>
        <form.AppField name="stock">
          {(field) => (
            <field.NumberField
              min={0}
              max={STOCK_MAX}
              enterKeyHint="done"
              decrementLabel={intl.formatMessage(stockDecrement)}
              incrementLabel={intl.formatMessage(stockIncrement)}
              description={ordered === 0 ? undefined : intl.formatMessage(orderedHelp, { ordered })}
              label={
                <FormattedMessage
                  id="staff.item.stock.label"
                  defaultMessage="Quantité préparée"
                  description="formulaire d'un plat : libellé du nombre de portions proposées"
                />
              }
            />
          )}
        </form.AppField>
      </div>
      <fieldset className={styles["options"]}>
        <legend className={styles["legend"]}>
          <FormattedMessage
            id="staff.item.options.legend"
            defaultMessage="Options"
            description="formulaire d'un plat : titre des options (garniture, ingrédient retiré…)"
          />
        </legend>
        <p className={styles["hint"]}>
          <FormattedMessage
            id="staff.item.options.help"
            defaultMessage="Facultatif : une garniture au choix, un ingrédient à retirer… Les options ne changent pas le prix."
            description="formulaire d'un plat : aide des options"
          />
        </p>
        <form.AppField name="groups" mode="array">
          {(groups) => (
            <>
              {groups.state.value.map((group, index) => (
                <fieldset key={group.id} className={styles["group"]}>
                  <legend className={styles["groupLegend"]}>
                    {intl.formatMessage(groupLegend, { index: index + 1 })}
                  </legend>
                  <form.AppField name={`groups[${index}].label`}>
                    {(field) => (
                      <field.TextField
                        autoComplete="off"
                        enterKeyHint="done"
                        placeholder={intl.formatMessage(groupLabelPlaceholder)}
                        label={
                          <FormattedMessage
                            id="staff.item.group.label.label"
                            defaultMessage="Nom de l'option"
                            description="formulaire d'un plat : libellé du nom d'une option"
                          />
                        }
                      />
                    )}
                  </form.AppField>
                  <form.AppField name={`groups[${index}].rule`}>
                    {(field) => (
                      <field.SegmentedRadio
                        legend={
                          <FormattedMessage
                            id="staff.item.rule.legend"
                            defaultMessage="Choix"
                            description="formulaire d'un plat : combien de choix d'une option une commande prend"
                          />
                        }
                        description={
                          <FormattedMessage
                            id="staff.item.rule.help"
                            defaultMessage="Obligatoire : un choix, ni plus ni moins. Facultatif : un choix au plus. Plusieurs : autant que voulu."
                            description="formulaire d'un plat : aide sous la règle d'une option"
                          />
                        }
                        options={RULES.map((rule) => ({
                          value: rule.value,
                          label: intl.formatMessage(rule.label),
                        }))}
                      />
                    )}
                  </form.AppField>
                  <form.AppField name={`groups[${index}].choices`} mode="array">
                    {(choices) => (
                      <div className={styles["choices"]}>
                        {choices.state.value.map((choice, at) => (
                          <div key={choice.id} className={styles["choice"]}>
                            <form.AppField name={`groups[${index}].choices[${at}].label`}>
                              {(field) => (
                                <field.TextField
                                  autoComplete="off"
                                  enterKeyHint="done"
                                  label={intl.formatMessage(choiceLabel, { index: at + 1 })}
                                />
                              )}
                            </form.AppField>
                            <IconButton
                              aria-label={intl.formatMessage(removeChoice, { index: at + 1 })}
                              disabled={choices.state.value.length === 1}
                              className={styles["remove"]}
                              onClick={() => {
                                choices.removeValue(at);
                              }}
                            >
                              <CloseIcon />
                            </IconButton>
                          </div>
                        ))}
                        <div className={styles["actions"]}>
                          <Button
                            size="small"
                            onClick={() => {
                              choices.pushValue({ id: newOptionId(), label: "" });
                            }}
                          >
                            <FormattedMessage
                              id="staff.item.choice.add"
                              defaultMessage="Ajouter un choix"
                              description="formulaire d'un plat : bouton qui ajoute un choix à une option"
                            />
                          </Button>
                          <Button
                            size="small"
                            variant="ghost"
                            onClick={() => {
                              groups.removeValue(index);
                            }}
                          >
                            <FormattedMessage
                              id="staff.item.group.remove"
                              defaultMessage="Retirer cette option"
                              description="formulaire d'un plat : bouton qui retire une option et ses choix"
                            />
                          </Button>
                        </div>
                      </div>
                    )}
                  </form.AppField>
                </fieldset>
              ))}
              <div className={styles["actions"]}>
                <Button
                  onClick={() => {
                    groups.pushValue(newGroup());
                  }}
                >
                  <FormattedMessage
                    id="staff.item.group.add"
                    defaultMessage="Ajouter une option"
                    description="formulaire d'un plat : bouton qui ajoute une option (garniture, sauce…)"
                  />
                </Button>
              </div>
            </>
          )}
        </form.AppField>
      </fieldset>
      <form.FormAlert />
      <form.SubmitButton
        pendingLabel={
          <FormattedMessage
            id="staff.item.pending"
            defaultMessage="Enregistrement…"
            description="formulaire d'un plat : bouton pendant l'envoi"
          />
        }
      >
        {submitLabel}
      </form.SubmitButton>
    </Form>
  );
}
