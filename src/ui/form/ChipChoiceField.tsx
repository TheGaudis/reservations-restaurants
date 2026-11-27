import { Checkbox } from "@base-ui/react/checkbox";
import { CheckboxGroup } from "@base-ui/react/checkbox-group";
import { Field } from "@base-ui/react/field";
import { Fieldset } from "@base-ui/react/fieldset";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import type { ReactNode } from "react";

import { FieldShell, leaveField, useFieldMessages } from "@/ui/form/FieldShell";
import { useFieldContext } from "@/ui/form/form-context";
import { CheckIcon } from "@/ui/icons";

import styles from "@/ui/form/ChipChoiceField.module.css";
import fieldStyles from "@/ui/form/Field.module.css";

interface ChipOption {
  /** `""` in a group of `one`: the chip that chooses nothing. */
  value: string;
  label: ReactNode;
}

export interface ChipChoiceFieldProps {
  /** Name of the group (« Garniture, 1 au choix »). */
  legend: ReactNode;
  /** Names the group for assistive technologies only, when a heading above already says it. */
  hideLegend?: boolean | undefined;
  options: readonly ChipOption[];
  /** `one`: radios, a single choice; `several`: check boxes. */
  pick: "one" | "several";
  /**
   * A quiet word at the end of the row while the group waits for a choice (« à choisir »), not an error: the error
   * replaces it once the form is sent.
   */
  hint?: ReactNode | undefined;
}

/**
 * The choices of a group as pills in a wrapping row, bound to a `string[]` field: the compact sibling of
 * `ChoiceField`, for a group repeated on several lines. A taken pill is filled and ticked.
 */
export function ChipChoiceField({
  legend,
  hideLegend = false,
  options,
  pick,
  hint,
}: ChipChoiceFieldProps) {
  const field = useFieldContext<string[]>();
  const fieldMessages = useFieldMessages(field);
  const hinted = hint !== undefined && !fieldMessages.invalid;
  const describedBy = hinted ? fieldMessages.helpId : fieldMessages.describedBy;
  const blur = () => {
    leaveField(field);
  };
  const group =
    pick === "one" ? (
      <RadioGroup
        value={field.state.value[0] ?? ""}
        onValueChange={(value) => {
          const option = options.find((candidate) => candidate.value === value);
          if (option !== undefined) field.handleChange(option.value === "" ? [] : [option.value]);
        }}
        aria-describedby={describedBy}
        className={styles["fieldset"]}
      />
    ) : (
      <CheckboxGroup
        value={field.state.value}
        onValueChange={(value) => {
          field.handleChange(
            options.filter((option) => value.includes(option.value)).map((option) => option.value),
          );
        }}
        aria-describedby={describedBy}
        className={styles["fieldset"]}
      />
    );
  return (
    <FieldShell field={field} messages={fieldMessages}>
      <Fieldset.Root render={group} data-invalid={fieldMessages.invalid || undefined}>
        <Fieldset.Legend className={hideLegend ? "visually-hidden" : fieldStyles["label"]}>
          {legend}
        </Fieldset.Legend>
        <div className={styles["chips"]}>
          {options.map((option) =>
            pick === "one" ? (
              <Radio.Root
                key={option.value}
                value={option.value}
                onBlur={blur}
                className={styles["chip"]}
              >
                <Radio.Indicator keepMounted className={styles["check"]}>
                  <CheckIcon />
                </Radio.Indicator>
                {option.label}
              </Radio.Root>
            ) : (
              <Checkbox.Root
                key={option.value}
                value={option.value}
                nativeButton
                render={(props) => <button {...props} type="button" />}
                onBlur={blur}
                className={styles["chip"]}
              >
                <Checkbox.Indicator keepMounted className={styles["check"]}>
                  <CheckIcon />
                </Checkbox.Indicator>
                {option.label}
              </Checkbox.Root>
            ),
          )}
          {hinted ? (
            <Field.Description id={fieldMessages.helpId} className={styles["hint"]}>
              {hint}
            </Field.Description>
          ) : null}
        </div>
      </Fieldset.Root>
    </FieldShell>
  );
}
