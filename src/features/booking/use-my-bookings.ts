import { useQuery, useSuspenseQuery } from "@tanstack/react-query";

import { myBookingsQuery, type MyBooking } from "@/features/booking/bookings-query";
import { meQuery } from "@/features/session/me";

const NONE: readonly MyBooking[] = [];

/**
 * The bookings of the signed-in account, live. A visitor has none and the backend is not asked. `undefined` while
 * the first answer is on its way, and after a failure: a page that cannot do without them shows itself as loading.
 * Not a suspense query: at sign-out the backend refuses this query a moment before the account is known to be
 * gone, and that refusal must not reach the error page.
 */
export function useMyBookings(): readonly MyBooking[] | undefined {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data } = useQuery({ ...myBookingsQuery, enabled: me !== null });
  if (me === null) return NONE;
  return data;
}
