import { Skeleton } from "@/ui/feedback/Skeleton";
import { Page } from "@/ui/layout/Page";

/** What a route shows while its loader waits for the backend. */
export function PagePending() {
  return (
    <Page busy title={<Skeleton shape="title" width="40%" />}>
      <Skeleton shape="card" />
      <Skeleton shape="card" />
    </Page>
  );
}
