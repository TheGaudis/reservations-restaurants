import { expect } from "storybook/test";

import { DayFollowers } from "@/features/staff/DayFollowers";
import { menuService } from "@/test/services";
import { followedBy, STAFF_ACCOUNTS, STAFF_ME, staffService } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const day = staffService(menuService());

const meta = preview.meta({
  component: DayFollowers,
  args: {
    service: followedBy(
      day,
      ["florian.durand@lycee.example", "staff@example.test"],
      "Florian Durand",
    ),
    me: STAFF_ME,
    accounts: STAFF_ACCOUNTS,
  },
});

/** A day a colleague opened, followed by them and by the account: « Ne plus suivre ». */
export const Followed = meta.story();

/** A day the account does not follow: « Suivre ce jour ». */
export const NotFollowed = meta.story({
  args: { service: followedBy(day, ["zoe.petit@lycee.example"], "Zoé Petit") },
});

/** A day created before openers were recorded, or by the seed, that nobody follows. */
export const NobodyFollows = meta.story({ args: { service: followedBy(day, [], null) } });

/** The list of colleagues unfolded: each with their address, which tells namesakes apart. */
export const Colleagues = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText("Ajouter ou retirer un collègue"));
    await expect(
      canvas.getByRole("button", { name: "Retirer Florian Durand du suivi du jour" }),
    ).toBeVisible();
  },
});
