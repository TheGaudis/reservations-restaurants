import type { ReactNode } from "react";

import styles from "@/ui/layout/Panel.module.css";

/** Restaurant accent of a container; without it, the three colours of the school. */
export type PanelAccent = "r1" | "r2";

interface PanelProps {
  accent?: PanelAccent | undefined;
  children: ReactNode;
}

/** White card under a coloured edge: one column of the site. */
export function Panel({ accent, children }: PanelProps) {
  return (
    <section className={styles["panel"]} data-accent={accent}>
      {children}
    </section>
  );
}

interface PanelTitleProps {
  level: 1 | 2;
  children: ReactNode;
}

/** Title of a panel, after the oblique mark of the logo. */
export function PanelTitle({ level, children }: PanelTitleProps) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <Heading className={styles["title"]}>
      <span className={styles["titleText"]}>{children}</span>
    </Heading>
  );
}

/** Muted line under the title of a panel. */
export function PanelDescription({ children }: { children: ReactNode }) {
  return <p className={styles["description"]}>{children}</p>;
}
