import { Skeleton } from "@/ui/feedback/Skeleton";

import preview from "../../../.storybook/preview";

// A page still loading: its title, a line, a card.
function PageSkeleton({ still }: { still: boolean }) {
  return (
    <div aria-busy="true" style={{ display: "grid", gap: "var(--space-4)", maxWidth: "28rem" }}>
      <Skeleton shape="title" width="55%" still={still} />
      <Skeleton width="80%" still={still} />
      <Skeleton shape="card" still={still} />
    </div>
  );
}

const meta = preview.meta({ component: PageSkeleton, args: { still: false } });

export const Loading = meta.story();

/** Load failure: the shimmer stops. */
export const Still = meta.story({ args: { still: true } });
