import { AgendaPending, ColumnsPending, PagePending } from "@/features/shell/PagePending";

import preview from "../../../.storybook/preview";

const meta = preview.meta({ component: PagePending });

export const Column = meta.story({});

export const HomeAgenda = meta.story({ render: () => <AgendaPending /> });

export const StaffColumns = meta.story({ render: () => <ColumnsPending /> });
