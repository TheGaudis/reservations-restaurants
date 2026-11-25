import { UpcomingBookings } from "@/features/booking/UpcomingBookings";
import type { Role } from "@/features/session/me";
import { myBooking } from "@/test/bookings";
import { TEST_NOW, TODAY } from "@/test/clock";
import { aristideService, menuService } from "@/test/services";

import preview from "../../../.storybook/preview";

/** Today's service, past its closing time. */
const today = { ...menuService(22, TODAY), closesAt: TEST_NOW - 1 };

const user: Role = "user";
const staff: Role = "staff";

const meta = preview.meta({
  component: UpcomingBookings,
  args: {
    bookings: [myBooking(menuService(22))],
    role: user,
    today: TODAY,
    now: TEST_NOW,
  },
});

/** One booking that can still change until its closing time. */
export const One = meta.story();

/** One seat only. */
export const OneSeat = meta.story({
  args: {
    bookings: [myBooking(menuService(22), { guests: { students: 1, staff: 0, externals: 0 } })],
  },
});

/** Bookings in both restaurants, the soonest first. */
export const BothRestaurants = meta.story({
  args: { bookings: [myBooking(menuService(22)), myBooking(aristideService())] },
});

/** Past its closing time, for a `user`: it can no longer change online. */
export const CutoffPassed = meta.story({ args: { bookings: [myBooking(today)] } });

/** The same booking for staff, who still change it after the closing time. */
export const CutoffPassedForStaff = meta.story({
  args: { bookings: [myBooking(today)], role: staff },
});
