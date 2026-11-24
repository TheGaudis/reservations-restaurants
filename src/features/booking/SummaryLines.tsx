import { useId, type ReactNode } from "react";

import styles from "@/features/booking/SummaryLines.module.css";

export interface SummaryLine {
  /** Unique in the list. */
  key: string;
  label: ReactNode;
  value: ReactNode;
  /** The last line of a booking: its amount, larger and in the accent colour. */
  total?: boolean;
}

interface SummaryLinesProps {
  /** Small capitals above the lines. */
  title: ReactNode;
  lines: readonly SummaryLine[];
  /** Muted line under the list (a link to change what the lines show). */
  foot?: ReactNode;
}

/** Label and value pairs over dashed rules: who a booking is for, or what it holds. */
export function SummaryLines({ title, lines, foot }: SummaryLinesProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className={`kicker ${styles["title"]}`}>
        {title}
      </h2>
      <ul className={styles["lines"]}>
        {lines.map((line) => (
          <li key={line.key} data-total={line.total === true || undefined}>
            <span>{line.label}</span>
            <b>{line.value}</b>
          </li>
        ))}
      </ul>
      {foot === undefined ? null : <p className={styles["foot"]}>{foot}</p>}
    </section>
  );
}
