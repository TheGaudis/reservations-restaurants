import type { ReactNode } from "react";

import { SiteFooter } from "@/features/shell/SiteFooter";
import { SiteHeader } from "@/features/shell/SiteHeader";

import styles from "@/features/shell/PageFrame.module.css";

/** Frame of every page: the top bar, then the `<main>` of the route and the foot. */
export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <div className={styles["wrap"]}>
        {children}
        <SiteFooter />
      </div>
    </>
  );
}
