import { userEvent } from "storybook/test";

import { PastMenuPicker } from "@/features/staff/PastMenuPicker";
import { menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: PastMenuPicker,
  args: {
    services: [
      { ...menuService(10, "2026-10-01"), theme: "Bretagne" },
      { ...menuService(10, "2026-09-29"), theme: "" },
    ],
    onPick: () => undefined,
  },
});

/** Folded: one line above the menu. */
export const Folded = meta.story();

/** Unfolded: the latest days, one button each. */
export const Unfolded = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText("Reprendre un jour précédent"));
  },
});
