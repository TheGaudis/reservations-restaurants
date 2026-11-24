import type { ReactNode } from "react";

import { SiteFooter } from "@/features/shell/SiteFooter";
import { SiteHeader } from "@/features/shell/SiteHeader";

import styles from "@/features/shell/PageFrame.module.css";

/** Frame of every page: the three-colour stripe, then the header, the `<main>` of the route and the foot. */
export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <div className={styles["stripe"]} aria-hidden="true" />
      <div className={styles["wrap"]}>
        <SiteHeader />
        {children}
        <SiteFooter />
      </div>
    </>
  );
}
