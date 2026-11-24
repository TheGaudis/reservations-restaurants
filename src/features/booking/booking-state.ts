import type { IsoDate } from "@/domain/paris";
import type { MyBooking } from "@/features/booking/bookings-query";
import { bookingState, canChangeBooking } from "@/features/services/service-state";
import type { Service } from "@/features/services/services-query";
import type { Role } from "@/features/session/me";

/**
 * What the booking page of a service shows to a signed-in account:
 * `new`, `edit`: the form, empty or filled with the account's booking;
 * `profileIncomplete`: the account has no name yet, which a booking copies;
 * `items`: a takeaway service, not bookable online yet;
 * `noService`, `cancelled`, `past`, `closed`, `full`: why nothing can be booked or changed.
 */
export type BookingPageState =
  | "new"
  | "edit"
  | "profileIncomplete"
  | "items"
  | "noService"
  | "cancelled"
  | "past"
  | "closed"
  | "full";

interface BookingPageInput {
  /** `null`: the restaurant does not open that day. */
  service: Service | null;
  /** The account holds an active booking on the service. */
  booked: boolean;
  role: Role;
  /** The account's profile has a name. */
  named: boolean;
  today: IsoDate;
  now: number;
}

/** The booking mutations check all of it again. */
export function bookingPageState({
  service,
  booked,
  role,
  named,
  today,
  now,
}: BookingPageInput): BookingPageState {
  if (service === null) return "noService";
  const state = bookingState(service, today, now, role);
  if (state === "cancelled" || state === "past" || state === "closed") return state;
  if (service.detail.mode === "items") return "items";
  if (booked) return "edit";
  if (state === "full") return "full";
  return named ? "new" : "profileIncomplete";
}

/** State of a booking in the account's list. A booking on a cancelled service stays `active` in the data. */
export type BookingStatus = "confirmed" | "cancelled" | "serviceCancelled";

export function bookingStatus(booking: MyBooking): BookingStatus {
  if (booking.status === "cancelled") return "cancelled";
  return booking.service.status === "cancelled" ? "serviceCancelled" : "confirmed";
}

interface SplitBookings {
  /** Confirmed, today or later: the soonest first. */
  upcoming: MyBooking[];
  /** Past or cancelled: the most recent first. */
  others: MyBooking[];
}

export function splitBookings(bookings: readonly MyBooking[], today: IsoDate): SplitBookings {
  const isUpcoming = (booking: MyBooking) =>
    bookingStatus(booking) === "confirmed" && booking.service.date >= today;
  return {
    upcoming: bookings
      .filter(isUpcoming)
      .toSorted((a, b) => a.service.date.localeCompare(b.service.date)),
    others: bookings
      .filter((booking) => !isUpcoming(booking))
      .toSorted((a, b) => b.service.date.localeCompare(a.service.date)),
  };
}

/** Whether the account can still edit or cancel `booking` on its booking page. */
export function isChangeable(booking: MyBooking, role: Role, today: IsoDate, now: number): boolean {
  return booking.status === "active" && canChangeBooking(booking.service, role, today, now);
}
