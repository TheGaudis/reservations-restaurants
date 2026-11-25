import type { ReactNode } from "react";

import styles from "@/features/services/ServiceCard.module.css";

/** Row of buttons under a service. */
export function ServiceActions({ children }: { children: ReactNode }) {
  return <div className={styles["actions"]}>{children}</div>;
}

/** Why « Réserver » is missing: « Complet. » */
export function ServiceRemark({ children }: { children: ReactNode }) {
  return <p className={styles["remark"]}>{children}</p>;
}

interface TextBlockProps {
  /** Small capitals above the text. */
  label: ReactNode;
  /** Shown as is. Empty: no block. */
  text: string;
}

/** Small capitals over a text. */
export function ServiceTextBlock({ label, text }: TextBlockProps) {
  if (text === "") return null;
  return (
    <div className={styles["block"]}>
      <span className="kicker">{label}</span>
      <p className={styles["text"]}>{text}</p>
    </div>
  );
}
