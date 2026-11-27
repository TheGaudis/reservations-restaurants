import { DraftPanel } from "@/features/staff/DraftPanel";
import { TODAY } from "@/test/clock";
import { itemsDraft, menuDraft } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: DraftPanel,
  args: { service: menuDraft(), today: TODAY },
});

/** A menu draft just created: the menu and the seats are missing, « Publier » waits for them. */
export const MenuMissing = meta.story();

/** A takeaway draft without items. */
export const ItemsMissing = meta.story({ args: { service: itemsDraft() } });

/** Nothing is missing: « Publier » is offered. */
export const Ready = meta.story({
  args: { service: menuDraft({ menu: "Velouté, suprême de volaille, tarte fine", capacity: 24 }) },
});
