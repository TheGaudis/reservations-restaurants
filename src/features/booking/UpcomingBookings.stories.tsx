import { UpcomingBookings } from "@/features/booking/UpcomingBookings";
import { myBooking, myOrder } from "@/test/bookings";
import { TODAY } from "@/test/clock";
import { aristideService, itemsService, menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

const five = [
  myBooking(menuService(22), { guests: { students: 1, staff: 0, externals: 0 } }),
  myBooking(aristideService()),
  myOrder(itemsService()),
  myBooking(menuService(3, "2026-10-13")),
  myBooking(menuService(3, "2931-03-06")),
];

const meta = preview.meta({
  component: UpcomingBookings,
  args: { bookings: five.slice(0, 1), today: TODAY, all: false },
});

/** One booking of one seat. */
export const One = meta.story();

/** A booking and an order in both restaurants, the soonest first. */
export const BothRestaurants = meta.story({ args: { bookings: five.slice(0, 3) } });

/** Five: the soonest three, then a link to the rest. */
export const Capped = meta.story({ args: { bookings: five } });

/** All five asked for; one far ahead says its year. */
export const All = meta.story({ args: { bookings: five, all: true } });
