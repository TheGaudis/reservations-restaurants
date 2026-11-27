import type { ReactNode } from "react";

import { CheckIcon, ErrorIcon, WarningIcon } from "@/ui/icons";

import styles from "@/ui/feedback/Alert.module.css";

// Messages about a state of the page: the colour always comes with words.

export interface AlertProps {
  /** `success`: something was done (an email sent), and what to do next. */
  tone?: "danger" | "warning" | "success" | undefined;
  /**
   * Role of the message: `alert` interrupts the screen reader (load failure), `status` waits for a
   * pause; none for a text that is there from the start. Set on the text only, so the action stays
   * out of the announcement.
   */
  live?: "alert" | "status" | undefined;
  /** Button next to the text of a box (« Réessayer »). */
  action?: ReactNode;
  /** The message, already formatted; a title in `<b>` takes the state colour. */
  children: ReactNode;
  /** `note` draws a `Note`. */
  variant?: "box" | "note" | undefined;
}

/** Framed message with its icon and an action (load failure). */
export function Alert({ variant = "box", tone = "danger", live, action, children }: AlertProps) {
  if (variant === "note")
    return (
      <Note tone={tone} live={live}>
        {children}
      </Note>
    );
  return (
    <div className={styles["box"]} data-tone={tone}>
      <span className={styles["icon"]} aria-hidden="true">
        {tone === "warning" ? <WarningIcon /> : null}
        {tone === "danger" ? <ErrorIcon /> : null}
        {tone === "success" ? <CheckIcon /> : null}
      </span>
      <p className={styles["text"]} role={live}>
        {children}
      </p>
      {action}
    </div>
  );
}

/** Short warning inside a card. */
export function Note({ tone = "danger", live, children }: Omit<AlertProps, "action" | "variant">) {
  return (
    <p className={styles["note"]} data-tone={tone} role={live}>
      {children}
    </p>
  );
}

/** Red strip at the top of the page, « ⚠ » drawn as an icon. */
export function Banner({ children }: { children: ReactNode }) {
  return (
    <p className={styles["banner"]}>
      <WarningIcon />
      {children}
    </p>
  );
}
