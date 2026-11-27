import { Button as BaseButton } from "@base-ui/react/button";

import styles from "@/ui/button/Stepper.module.css";

// Glyphs of the buttons; the buttons are named by `decrementLabel` and `incrementLabel`.
const MINUS = "−";
const PLUS = "+";

export interface StepperProps {
  value: number;
  /** Names the group (« Lasagnes maison »). */
  label: string;
  decrementLabel: string;
  incrementLabel: string;
  onDecrement: () => void;
  onIncrement: () => void;
  /** The value cannot go lower; defaults to `value <= 0`. */
  atMin?: boolean | undefined;
  /** The value cannot go higher (stock reached). */
  atMax?: boolean | undefined;
}

/**
 * − value + not bound to a field: each press is an act of the parent (add a line, remove one). The value is
 * announced as it changes. 44 px buttons on a touch screen.
 */
export function Stepper({
  value,
  label,
  decrementLabel,
  incrementLabel,
  onDecrement,
  onIncrement,
  atMin = value <= 0,
  atMax = false,
}: StepperProps) {
  return (
    <fieldset className={styles["stepper"]}>
      <legend className="visually-hidden">{label}</legend>
      <BaseButton
        className={styles["step"]}
        aria-label={decrementLabel}
        disabled={atMin}
        onClick={onDecrement}
      >
        <span aria-hidden="true">{MINUS}</span>
      </BaseButton>
      <output className={styles["value"]} aria-live="polite" data-zero={value === 0 || undefined}>
        {value}
      </output>
      <BaseButton
        className={styles["step"]}
        aria-label={incrementLabel}
        disabled={atMax}
        onClick={onIncrement}
      >
        <span aria-hidden="true">{PLUS}</span>
      </BaseButton>
    </fieldset>
  );
}
