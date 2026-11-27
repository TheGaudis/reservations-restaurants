import type { ReactNode } from "react";

import { Panel, PanelDescription, PanelTitle, type PanelAccent } from "@/ui/layout/Panel";

import styles from "@/ui/layout/Page.module.css";

export interface PageProps {
  /** Above the panel: the way back to the page this one is reached from. */
  back?: ReactNode;
  /** Between the way back and the panel: a card of its own that comes before the page's content. */
  lead?: ReactNode;
  /** Small line above the title (the restaurant of a staff page); the title of the browser tab takes it too. */
  kicker?: ReactNode;
  title: ReactNode;
  /** Muted line under the title (what the restaurant serves). */
  description?: ReactNode;
  accent?: PanelAccent | undefined;
  /** `aria-busy` while the content is a skeleton. */
  busy?: boolean | undefined;
  children?: ReactNode;
}

/** The `<main>` of a screen made of one column: its panel, one `<h1>`, then the content. */
export function Page({
  back,
  lead,
  kicker,
  title,
  description,
  accent,
  busy = false,
  children,
}: PageProps) {
  return (
    <main className={styles["main"]} aria-busy={busy || undefined}>
      {back === undefined ? null : <div className={styles["back"]}>{back}</div>}
      {lead}
      <Panel accent={accent}>
        {kicker === undefined ? null : (
          <p className={`kicker ${styles["kicker"]}`} data-page-context>
            {kicker}
          </p>
        )}
        <PanelTitle level={1}>{title}</PanelTitle>
        {description === undefined ? null : <PanelDescription>{description}</PanelDescription>}
        <div className={styles["content"]}>{children}</div>
      </Panel>
    </main>
  );
}
