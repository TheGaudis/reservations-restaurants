import { Skeleton } from "@/ui/feedback/Skeleton";
import { Panel } from "@/ui/layout/Panel";

import styles from "@/features/shell/PagePending.module.css";

const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** Title and description of a panel still loading. */
function HeadSkeleton() {
  return (
    <div className={styles["head"]}>
      <Skeleton shape="title" width="55%" />
      <Skeleton width="80%" />
    </div>
  );
}

/** What a route shows while its loader waits for the backend: a column without text, never a « Chargement ». */
export function PagePending() {
  return (
    <main className={styles["column"]} aria-busy="true">
      <Panel>
        <HeadSkeleton />
        <Skeleton shape="card" />
      </Panel>
    </main>
  );
}

/** Pending state of a restaurant page: its calendar and the card of the day. */
export function CalendarPending() {
  return (
    <main className={styles["column"]} aria-busy="true">
      <Panel>
        <HeadSkeleton />
        <div className={styles["calendarHeader"]}>
          <Skeleton shape="circle" />
          <Skeleton width="40%" />
          <Skeleton shape="circle" />
        </div>
        <div className={styles["grid"]}>
          {WEEK.map((day) => (
            <Skeleton key={day} shape="cell" />
          ))}
        </div>
        <Skeleton shape="card" />
      </Panel>
    </main>
  );
}

/** Pending state of the home page: one column per restaurant. */
export function ColumnsPending() {
  return (
    <main className={styles["columns"]} aria-busy="true">
      <Panel>
        <HeadSkeleton />
        <Skeleton shape="card" />
      </Panel>
      <Panel>
        <HeadSkeleton />
        <Skeleton shape="card" />
      </Panel>
    </main>
  );
}
