import { CalendarPending, ColumnsPending, PagePending } from "@/features/shell/PagePending";

import preview from "../../../.storybook/preview";

const meta = preview.meta({ component: PagePending });

export const Column = meta.story({});

export const Calendar = meta.story({ render: () => <CalendarPending /> });

export const HomeColumns = meta.story({ render: () => <ColumnsPending /> });
