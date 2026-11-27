import { pinnedDays } from "@/features/staff/next-service";
import { PinnedDays } from "@/features/staff/PinnedDays";
import { RESTAURANTS } from "@/test/restaurants";
import { aristideService, itemsService, menuService } from "@/test/services";
import { staffDay } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const ORDER = RESTAURANTS.map((restaurant) => restaurant.slug);

const meta = preview.meta({
  component: PinnedDays,
  args: {
    pinned: pinnedDays([staffDay(menuService(22, "2026-10-06"))], ORDER),
    restaurants: RESTAURANTS,
  },
});

/** The next published day, nearly full: the whole card is its link. */
export const NextService = meta.story();

/** The next day is one the account follows: one card, marked « Suivi ». */
export const Followed = meta.story({
  args: {
    pinned: pinnedDays([staffDay(menuService(8, "2026-10-06"), { following: true })], ORDER),
  },
});

/** Both restaurants open the next date: the date once, a line and a link for each, in their order. */
export const BothRestaurants = meta.story({
  args: {
    pinned: pinnedDays(
      [staffDay(menuService(22, "2026-10-06")), staffDay(itemsService("2026-10-06"))],
      ORDER,
    ),
  },
});

/** The account follows a later day only: a smaller card for it beside the next service. */
export const FollowedLater = meta.story({
  args: {
    pinned: pinnedDays(
      [staffDay(menuService(22, "2026-10-06")), staffDay(aristideService(), { following: true })],
      ORDER,
    ),
  },
});

/** A takeaway day: its orders in place of the seats. */
export const Takeaway = meta.story({
  args: { pinned: pinnedDays([staffDay(itemsService("2026-10-06"), { orders: 4 })], ORDER) },
});
