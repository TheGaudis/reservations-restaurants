import { StaffBookingList } from "@/features/staff/StaffBookingList";
import { SAMPLE_BOOKINGS, staffBooking } from "@/test/staff-services";

import preview from "../../../.storybook/preview";

const meta = preview.meta({ component: StaffBookingList, args: { bookings: SAMPLE_BOOKINGS } });

/** By name, observations inline, the cancelled booking folded away. */
export const Bookings = meta.story();

/** No booking yet. */
export const Empty = meta.story({ args: { bookings: [] } });

/** A booking whose account was removed since. */
export const RemovedAccount = meta.story({
  args: { bookings: [staffBooking(null, { className: null })] },
});
