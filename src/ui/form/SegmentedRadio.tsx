import { Fieldset } from "@base-ui/react/fieldset";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import type { ReactNode } from "react";

import { FieldShell, leaveField, useFieldMessages } from "@/ui/form/FieldShell";
import { useFieldContext } from "@/ui/form/form-context";
import { CheckIcon } from "@/ui/icons";
import { SegmentLabel } from "@/ui/SegmentLabel";

import fieldStyles from "@/ui/form/Field.module.css";
import styles from "@/ui/form/SegmentedRadio.module.css";
import segmented from "@/ui/segmented.module.css";

interface SegmentedRadioOption<T extends string> {
  value: T;
  label: ReactNode;
}

export interface SegmentedRadioProps<T extends string> {
  /** Name of the group (« Tarif »). */
  legend: ReactNode;
  /** Names the group for assistive technologies only. */
  hideLegend?: boolean | undefined;
  /** Help under the group. */
  description?: ReactNode;
  /** One option is allowed. */
  options: ReadonlyArray<SegmentedRadioOption<T>>;
}

/**
 * Exclusive choice inside a form, drawn as Material 3 segmented buttons: a radio group, so the
 * arrow keys move the choice and Tab enters and leaves the group at once. A field at `null` has no
 * option checked until the person picks one.
 */
export function SegmentedRadio<T extends string>({
  legend,
  hideLegend = false,
  description,
  options,
}: SegmentedRadioProps<T>) {
  const field = useFieldContext<T | null>();
  const fieldMessages = useFieldMessages(field);
  return (
    <FieldShell field={field} messages={fieldMessages} description={description}>
      <Fieldset.Root
        render={
          <RadioGroup
            value={field.state.value}
            onValueChange={(value) => {
              const option = options.find((candidate) => candidate.value === value);
              if (option !== undefined) field.handleChange(option.value);
            }}
            aria-describedby={fieldMessages.describedBy}
            className={styles["fieldset"]}
          />
        }
      >
        <Fieldset.Legend className={hideLegend ? "visually-hidden" : fieldStyles["label"]}>
          {legend}
        </Fieldset.Legend>
        <div className={styles["group"]}>
          {options.map((option) => (
            <Radio.Root
              key={option.value}
              value={option.value}
              onBlur={() => {
                leaveField(field);
              }}
              className={styles["segment"]}
            >
              <Radio.Indicator keepMounted className={segmented["check"]}>
                <CheckIcon />
              </Radio.Indicator>
              <SegmentLabel>{option.label}</SegmentLabel>
            </Radio.Root>
          ))}
        </div>
      </Fieldset.Root>
    </FieldShell>
  );
}
