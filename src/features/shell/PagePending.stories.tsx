import {
  AgendaPending,
  CalendarPending,
  ColumnsPending,
  PagePending,
} from "@/features/shell/PagePending";

import preview from "../../../.storybook/preview";

const meta = preview.meta({ component: PagePending });

export const Column = meta.story({});

export const Calendar = meta.story({ render: () => <CalendarPending /> });

export const HomeAgenda = meta.story({ render: () => <AgendaPending /> });

export const StaffColumns = meta.story({ render: () => <ColumnsPending /> });
