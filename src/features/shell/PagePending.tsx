import { FormattedMessage } from "react-intl";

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

/**
 * Appears after a few seconds of waiting, by a CSS delay: a visitor who is offline, or whose connection to the
 * backend never opens, would otherwise watch the skeleton forever. An `<output>` is a `status` region.
 */
function SlowNotice() {
  return (
    <output className={styles["slow"]}>
      <FormattedMessage
        id="shell.pending.slow"
        defaultMessage="La connexion est lente. Vérifiez votre réseau : la page s'affichera dès que le service répondra."
        description="message qui apparaît après quelques secondes sous une page qui n'arrive pas à charger"
      />
    </output>
  );
}

/** What a route shows while its loader waits for the backend: a column without text until the wait is long. */
export function PagePending() {
  return (
    <main className={styles["column"]} aria-busy="true">
      <Panel>
        <HeadSkeleton />
        <Skeleton shape="card" />
      </Panel>
      <SlowNotice />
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
      <SlowNotice />
    </main>
  );
}

/** Pending state of the home page: the cards of its agenda. */
export function AgendaPending() {
  return (
    <main className={styles["agenda"]} aria-busy="true">
      <Skeleton shape="title" width="40%" />
      <div className={styles["cards"]}>
        <Skeleton shape="card" />
        <Skeleton shape="card" />
        <Skeleton shape="card" />
      </div>
      <SlowNotice />
    </main>
  );
}

/** Pending state of the staff dashboard: one column per restaurant. */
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
      <SlowNotice />
    </main>
  );
}
