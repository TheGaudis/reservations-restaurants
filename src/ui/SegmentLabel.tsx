import type { ReactNode } from "react";

import styles from "@/ui/segmented.module.css";

/**
 * The label of a segment, as wide as its selected, bolder self: a hidden bold copy holds the width, so that a
 * segment keeps its size when the selection moves.
 */
export function SegmentLabel({ children }: { children: ReactNode }) {
  return (
    <span className={styles["label"]}>
      <span>{children}</span>
      <span className={styles["labelBold"]} aria-hidden="true">
        {children}
      </span>
    </span>
  );
}
