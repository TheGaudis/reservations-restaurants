import { ColumnsPending, HomeSkeleton, PagePending } from "@/features/shell/PagePending";
import { RESTAURANTS } from "@/test/restaurants";

import preview from "../../../.storybook/preview";

const meta = preview.meta({ component: PagePending });

export const Column = meta.story({});

/** The home page of a visitor: the card of the site, then the agenda in its shape. */
export const HomeOfAVisitor = meta.story({ render: () => <HomeSkeleton brand={RESTAURANTS} /> });

/** The home page of an account: the agenda in its shape. */
export const HomeOfAnAccount = meta.story({ render: () => <HomeSkeleton brand={undefined} /> });

export const StaffColumns = meta.story({ render: () => <ColumnsPending /> });
