import type { ReactNode } from "react";

import styles from "@/features/booking/SummaryLines.module.css";

export interface SummaryLine {
  /** Unique in the list. */
  key: string;
  label: ReactNode;
  value: ReactNode;
  /** The last line of a booking: its amount, larger and in the accent colour. */
  total?: boolean;
}

/** Label and value pairs over dashed rules: who a booking is for, or what it holds. */
export function SummaryLines({ lines }: { lines: readonly SummaryLine[] }) {
  return (
    <ul className={styles["lines"]}>
      {lines.map((line) => (
        <li key={line.key} data-total={line.total === true || undefined}>
          <span>{line.label}</span>
          <b>{line.value}</b>
        </li>
      ))}
    </ul>
  );
}
