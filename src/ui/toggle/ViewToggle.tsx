import { Toggle } from "@base-ui/react/toggle";
import { useState } from "react";
import type { ReactNode } from "react";

import { CheckIcon } from "@/ui/icons";

import styles from "@/ui/toggle/ViewToggle.module.css";

interface ViewToggleItem<V extends string> {
  value: V;
  label: ReactNode;
  /** « Collègue » opens the login panel: it names that panel and says whether it is open. */
  "aria-controls"?: string | undefined;
  "aria-expanded"?: boolean | undefined;
}

export interface ViewToggleProps<V extends string> {
  /**
   * Name of the group (« Mode d'accès », « Affichage du calendrier »), already formatted by `intl`.
   */
  "aria-label": string;
  items: ReadonlyArray<ViewToggleItem<V>>;
  value: V;
  /** A new item was chosen; pressing the current one again changes nothing. */
  onValueChange: (value: V) => void;
  /** `small`: 32 px, the calendar views. */
  size?: "default" | "small" | undefined;
  /** Takes the width of its container. */
  fullWidth?: boolean | undefined;
  /** Layout from the parent, and `--segment-min-width` (108 px segments of the header). */
  className?: string | undefined;
}

/**
 * Choice between views, drawn as Material 3 segmented buttons: toggle buttons with `aria-pressed`
 * in a named group. Each segment is a stop of the Tab key; Enter or Space chooses.
 */
export function ViewToggle<V extends string>({
  "aria-label": ariaLabel,
  items,
  value,
  onValueChange,
  size = "default",
  fullWidth = false,
  className,
}: ViewToggleProps<V>) {
  // Segment chosen by this user: it bounces once.
  const [popped, setPopped] = useState<V | null>(null);
  return (
    // A <fieldset> is a group (role "group"), named by aria-label.
    <fieldset
      aria-label={ariaLabel}
      data-size={size}
      data-full-width={fullWidth || undefined}
      className={className === undefined ? styles["group"] : `${styles["group"]} ${className}`}
    >
      {items.map((item) => (
        <Toggle
          key={item.value}
          pressed={item.value === value}
          onPressedChange={(pressed) => {
            // A second click on the pressed segment would release it: the view stays.
            if (!pressed) return;
            setPopped(item.value);
            onValueChange(item.value);
          }}
          aria-controls={item["aria-controls"]}
          aria-expanded={item["aria-expanded"]}
          data-pop={popped === item.value || undefined}
          className={styles["segment"]}
        >
          <span className={styles["check"]} aria-hidden="true">
            <CheckIcon />
          </span>
          <span>{item.label}</span>
        </Toggle>
      ))}
    </fieldset>
  );
}
