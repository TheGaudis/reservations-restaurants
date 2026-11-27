import { useState, type ReactNode } from "react";

import { LiveCountsSlot } from "@/features/shell/live-counts";
import { SiteFooter } from "@/features/shell/SiteFooter";
import { SiteHeader } from "@/features/shell/SiteHeader";

import styles from "@/features/shell/PageFrame.module.css";

/** Frame of every page: the top bar, then the `<main>` of the route and the foot. */
export function PageFrame({ children }: { children: ReactNode }) {
  // The element of the foot where a page puts the word about live counts.
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <>
      <SiteHeader />
      <div className={styles["wrap"]}>
        <LiveCountsSlot value={slot}>
          {children}
          <SiteFooter slot={setSlot} />
        </LiveCountsSlot>
      </div>
    </>
  );
}
