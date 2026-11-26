import { AgendaCard } from "@/features/services/AgendaCard";
import type { BookingState } from "@/features/services/service-state";
import { TEST_NOW, TODAY } from "@/test/clock";
import { aristideService, itemsService, menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

const open: BookingState = "open";
const full: BookingState = "full";
const closed: BookingState = "closed";

const meta = preview.meta({
  component: AgendaCard,
  args: {
    service: menuService(5),
    restaurantName: "Restaurant Pédagogique",
    state: open,
    booked: false,
  },
});

/** Plenty of seats left: « Réserver ». */
export const Open = meta.story();

/** Fewer than half the seats left: the count is stressed. */
export const FewSeatsLeft = meta.story({ args: { service: menuService(27) } });

/** No seat left: « Complet », and no action. */
export const Full = meta.story({ args: { service: menuService(30), state: full } });

/** Past its closing time, for a visitor or a `user`: no cutoff line, « Réservations closes ». */
export const CutoffPassed = meta.story({
  args: { service: { ...menuService(5, TODAY), closesAt: TEST_NOW - 1 }, state: closed },
});

/** The account holds a booking on it: « Voir ma réservation ». */
export const BookedByMe = meta.story({ args: { booked: true } });

/** Booked by the account on a full service: its booking stays reachable. */
export const BookedAndFull = meta.story({
  args: { service: menuService(30), state: full, booked: true },
});

/** The other restaurant, in its accent, without a theme. */
export const AristideWithoutTheme = meta.story({
  args: { service: { ...aristideService(), theme: "" }, restaurantName: "Aristide" },
});

/** A takeaway day: its items with their price and the portions left, no seat count and no tier prices. */
export const Takeaway = meta.story({
  args: { service: itemsService(), restaurantName: "Aristide" },
});

/** A takeaway day the account ordered on: « Voir ma commande ». */
export const TakeawayOrdered = meta.story({
  args: { service: itemsService(), restaurantName: "Aristide", booked: true },
});

/** A takeaway day whose items are all sold out: « Épuisé », no action. */
export const TakeawaySoldOut = meta.story({
  args: {
    service: itemsService(
      "2026-10-08",
      itemsService().detail.items.map((item) => ({ ...item, left: 0 })),
    ),
    restaurantName: "Aristide",
    state: "full",
  },
});
