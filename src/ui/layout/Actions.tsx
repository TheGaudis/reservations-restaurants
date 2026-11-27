import type { ReactNode } from "react";

import styles from "@/ui/layout/Actions.module.css";

/**
 * The actions of a form or a card, the main one first. On a phone they stack across the width, where a thumb finds
 * them at the same place on every page; wider, they sit in a row at their own width.
 */
export function Actions({ children }: { children: ReactNode }) {
  return <div className={styles["actions"]}>{children}</div>;
}
