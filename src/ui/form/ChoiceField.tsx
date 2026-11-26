import { Checkbox } from "@base-ui/react/checkbox";
import { CheckboxGroup } from "@base-ui/react/checkbox-group";
import { Fieldset } from "@base-ui/react/fieldset";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { useId, type ReactNode } from "react";

import { FieldShell, leaveField, useFieldMessages } from "@/ui/form/FieldShell";
import { useFieldContext } from "@/ui/form/form-context";
import { CheckIcon } from "@/ui/icons";

import styles from "@/ui/form/ChoiceField.module.css";
import fieldStyles from "@/ui/form/Field.module.css";

interface ChoiceOption {
  /** `""` in a group of `one`: the option that chooses nothing. */
  value: string;
  label: ReactNode;
}

export interface ChoiceFieldProps {
  /** Name of the group (« Garniture, 1 au choix »). */
  legend: ReactNode;
  options: readonly ChoiceOption[];
  /** `one`: radios, a single choice; `several`: check boxes. */
  pick: "one" | "several";
}

/**
 * Choices of a group bound to a `string[]` field, one per line at the height of a touch target: radios when one is
 * taken, check boxes otherwise. The rules on how many (at least, at most) are the form's validator.
 */
export function ChoiceField({ legend, options, pick }: ChoiceFieldProps) {
  const field = useFieldContext<string[]>();
  const fieldMessages = useFieldMessages(field);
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
        aria-describedby={fieldMessages.describedBy}
        className={styles["fieldset"]}
      />
    ) : (
      <CheckboxGroup
        value={field.state.value}
        onValueChange={(value) => {
          // In the order of the options, whatever order they were ticked in.
          field.handleChange(
            options.filter((option) => value.includes(option.value)).map((option) => option.value),
          );
        }}
        aria-describedby={fieldMessages.describedBy}
        className={styles["fieldset"]}
      />
    );
  return (
    <FieldShell field={field} messages={fieldMessages}>
      <Fieldset.Root render={group}>
        <Fieldset.Legend className={fieldStyles["label"]}>{legend}</Fieldset.Legend>
        <div className={styles["list"]}>
          {options.map((option) => (
            <Choice key={option.value} option={option} pick={pick} onBlur={blur} />
          ))}
        </div>
      </Fieldset.Root>
    </FieldShell>
  );
}

interface ChoiceProps {
  option: ChoiceOption;
  pick: ChoiceFieldProps["pick"];
  onBlur: () => void;
}

/** One line: the control and its text, the whole line clickable. */
function Choice({ option, pick, onBlur }: ChoiceProps) {
  // The field would name every control by the legend: each one is named by its own text.
  const nameId = useId();
  return (
    <label className={styles["choice"]}>
      {pick === "one" ? (
        <Radio.Root
          value={option.value}
          onBlur={onBlur}
          aria-labelledby={nameId}
          className={styles["radio"]}
        >
          <Radio.Indicator className={styles["dot"]} />
        </Radio.Root>
      ) : (
        <Checkbox.Root
          value={option.value}
          nativeButton
          render={(props) => <button {...props} type="button" />}
          onBlur={onBlur}
          aria-labelledby={nameId}
          className={styles["box"]}
        >
          <Checkbox.Indicator className={styles["indicator"]}>
            <CheckIcon />
          </Checkbox.Indicator>
        </Checkbox.Root>
      )}
      <span id={nameId}>{option.label}</span>
    </label>
  );
}
