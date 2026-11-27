import { useQuery } from "@tanstack/react-query";
import { FormattedMessage } from "react-intl";

import { restaurantsQuery, type Restaurant } from "@/features/restaurants/restaurant-query";
import { meQuery } from "@/features/session/me";
import { useSession } from "@/features/session/session-context";
import { BrandCard } from "@/features/shell/BrandCard";
import { Skeleton } from "@/ui/feedback/Skeleton";
import { Panel } from "@/ui/layout/Panel";

import styles from "@/features/shell/PagePending.module.css";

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

/** Pending state of the home page: the card of the site as the page draws it, for a visitor, then `HomeSkeleton`. */
export function AgendaPending() {
  const { data: me } = useQuery(meQuery);
  // Known once the site was visited in this tab; on a first load the card waits for them with the page.
  const { data: restaurants } = useQuery(restaurantsQuery);
  const session = useSession();
  return <HomeSkeleton brand={me === null && !session.loading ? restaurants : undefined} />;
}

/**
 * The home page in the shape it will have, so that nothing moves when it arrives: the card of the site naming
 * `brand` (none without it), the title and its filter, the ribbon of dates, a week, then dates and their rows; on a
 * wide screen the date in its column and the rows in theirs. Each line is as tall as the text it stands for.
 */
export function HomeSkeleton({ brand }: { brand: readonly Restaurant[] | undefined }) {
  return (
    <main className={styles["home"]} aria-busy="true">
      {brand === undefined ? null : <BrandCard restaurants={brand} />}
      <div className={styles["agenda"]}>
        <div className={styles["agendaHead"]}>
          <Bar className={styles["agendaTitle"]} />
          <Bar className={styles["filter"]} />
        </div>
        <div className={styles["weeks"]}>
          <div className={styles["ribbon"]}>
            <Bar className={styles["ribbonMonth"]} />
            <Bar className={styles["ribbonDates"]} />
          </div>
          <div className={styles["week"]}>
            <div className={styles["weekHead"]}>
              <Bar className={styles["weekName"]} />
              <span className={styles["laneNames"]}>
                <Bar className={styles["laneName"]} />
                <Bar className={styles["laneName"]} />
              </span>
            </div>
            <div className={styles["date"]}>
              <Bar className={styles["dateTitle"]} />
              <div className={styles["rows"]}>
                <Bar className={styles["row"]} />
                <Bar className={styles["row"]} />
              </div>
            </div>
            <div className={styles["date"]}>
              <Bar className={styles["dateTitle"]} />
              <div className={styles["rows"]}>
                <Bar className={styles["row"]} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <SlowNotice />
    </main>
  );
}

/** A box that its class sizes like what it stands for, filled by a skeleton. */
function Bar({ className }: { className: string | undefined }) {
  return (
    <span className={className}>
      <Skeleton shape="fill" />
    </span>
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
