import type { ReactNode } from "react";

import styles from "@/ui/layout/Page.module.css";

export interface PageProps {
  /** Small line above the title (the restaurant of a service page). */
  kicker?: ReactNode;
  title: ReactNode;
  /** `aria-busy` while the content is a skeleton. */
  busy?: boolean | undefined;
  children?: ReactNode;
}

/** The `<main>` of a screen: one `<h1>`, then the content, in the column of the site. */
export function Page({ kicker, title, busy = false, children }: PageProps) {
  return (
    <main className={styles["page"]} aria-busy={busy || undefined}>
      <header className={styles["header"]}>
        {kicker === undefined ? null : <p className="kicker">{kicker}</p>}
        <h1 className={styles["title"]}>{title}</h1>
      </header>
      {children}
    </main>
  );
}
