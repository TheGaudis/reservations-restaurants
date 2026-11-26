import { api } from "@convex/_generated/api";
import type { QueryClient } from "@tanstack/react-query";
import type { FunctionReturnType } from "convex/server";

import type { Service } from "@/features/services/services-query";
import { meQuery } from "@/features/session/me";
import { liveQuery } from "@/live-query";

/** The bookings of the signed-in account. The backend refuses it to a visitor: read it through `useMyBookings`. */
export const myBookingsQuery = liveQuery(api.bookings.mine, {});

export type MyBooking = FunctionReturnType<typeof api.bookings.mine>[number];

/**
 * Loader step of a page that shows the account's bookings: preloads them when someone is signed in. A failure is
 * left to the page, which reads the same query: it must not replace a public page by an error.
 */
export async function loadMyBookings(queryClient: QueryClient): Promise<void> {
  const me = await queryClient.ensureQueryData(meQuery);
  if (me === null) return;
  try {
    await queryClient.ensureQueryData(myBookingsQuery);
  } catch {
    // Read again by `useMyBookings`.
  }
}

/** The booking that holds the account's seats on a service, if any: at most one is active per service. */
export function activeBookingOn(
  bookings: readonly MyBooking[],
  serviceId: Service["id"],
): MyBooking | undefined {
  return bookings.find(
    (booking) => booking.service.id === serviceId && booking.status === "active",
  );
}

/** A booking of seats on a `menu` service. */
export type MyMenuBooking = Omit<MyBooking, "detail"> & {
  detail: Extract<MyBooking["detail"], { mode: "menu" }>;
};

export function isMenuBooking(booking: MyBooking): booking is MyMenuBooking {
  return booking.detail.mode === "menu";
}

/** An order of a takeaway day. */
export type MyOrder = Omit<MyBooking, "detail"> & {
  detail: Extract<MyBooking["detail"], { mode: "items" }>;
};

export function isOrder(booking: MyBooking): booking is MyOrder {
  return booking.detail.mode === "items";
}
