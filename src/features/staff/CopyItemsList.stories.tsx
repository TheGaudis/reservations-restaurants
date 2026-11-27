import { CopyItemsList } from "@/features/staff/CopyItemsList";
import { copySource } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const SOURCES = [
  copySource("2026-10-06", ["Lasagnes maison", "Bowl végétarien", "Cookie aux noix"]),
  copySource("2026-10-02", ["Lasagnes maison"], { status: "draft" }),
  copySource("2026-09-29", ["Tajine de légumes", "Semoule"], {
    status: "cancelled",
    theme: "Maroc",
  }),
];

const meta = preview.meta({
  component: CopyItemsList,
  args: { sources: SOURCES, copying: null, onCopy: () => undefined },
});

/** The earlier takeaway days of the restaurant, the latest first, a draft and a cancelled one marked. */
export const Days = meta.story();

/** One day being copied: its button waits, the others are disabled. */
export const Copying = meta.story({ args: { copying: SOURCES[0]?.id ?? null } });

/** No earlier takeaway day. */
export const Empty = meta.story({ args: { sources: [] } });
