import { fn, userEvent } from "storybook/test";

import { ConfirmButton } from "@/ui/button/ConfirmButton";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: ConfirmButton,
  args: {
    children: "Supprimer ce jour",
    detail: "Confirmer la suppression du jour et de toutes ses réservations",
    onConfirm: fn(),
    size: "small" as const,
  },
});

export const Rest = meta.story();

/** After the first click; back to rest after 4 s. */
export const Armed = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Supprimer ce jour" }));
  },
});

/** Day with bookings: the detail is also written next to the button. */
export const ArmedWithDetail = meta.story({
  args: {
    detail:
      "Confirmer la suppression du jour et de ses 3 réservations (les personnes ne seront pas prévenues)",
    showDetail: true,
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Supprimer ce jour" }));
  },
});

/** Second click sent, waiting for the script. */
export const Busy = meta.story({ args: { busy: true } });
