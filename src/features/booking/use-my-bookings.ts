import { useQuery, useSuspenseQuery } from "@tanstack/react-query";

import { myBookingsQuery, type MyBooking } from "@/features/booking/bookings-query";
import { meQuery } from "@/features/session/me";
import { refusalCode } from "@/refusal";

const NONE: readonly MyBooking[] = [];

interface MyBookings {
  /** `undefined` while the first answer is on its way, and after a failure. */
  bookings: readonly MyBooking[] | undefined;
  /** The backend did not answer: a page that cannot do without the bookings says so and offers `retry`. */
  failed: boolean;
  retry: () => void;
}

/**
 * The bookings of the signed-in account, live. A visitor has none and the backend is not asked.
 * Not a suspense query: at sign-out the backend refuses this query a moment before the account is known to be
 * gone, and that refusal must reach neither the error page nor `failed`.
 */
export function useMyBookings(): MyBookings {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data, error, refetch } = useQuery({ ...myBookingsQuery, enabled: me !== null });
  const retry = () => {
    void refetch();
  };
  if (me === null) return { bookings: NONE, failed: false, retry };
  return {
    bookings: data,
    failed: data === undefined && error !== null && refusalCode(error) !== "unauthenticated",
    retry,
  };
}
