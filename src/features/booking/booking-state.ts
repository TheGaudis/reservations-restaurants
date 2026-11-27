import type { IsoDate } from "@/domain/paris";
import type { MyBooking } from "@/features/booking/bookings-query";
import { bookingState, canChangeBooking } from "@/features/services/service-state";
import type { Service } from "@/features/services/services-query";
import type { Role } from "@/features/session/me";

/**
 * What the booking block of a service page shows:
 * `signIn`: a visitor, on a service that takes bookings, is asked to sign in;
 * `book`: a signed-in account without a booking books (after its name and tier, when the profile lacks them);
 * `booked`: the account's booking, which it edits and cancels while `canChangeBooking` allows;
 * `cancelled`, `past`, `closed`, `full`: why nothing can be booked.
 */
export type BookingBlockState =
  | "signIn"
  | "book"
  | "booked"
  | "cancelled"
  | "past"
  | "closed"
  | "full";

interface BookingBlockInput {
  service: Service;
  /** The signed-in account holds an active booking on the service. */
  booked: boolean;
  /** `null` for a visitor. */
  role: Role | null;
  today: IsoDate;
  now: number;
}

/** The booking mutations check all of it again. */
export function bookingBlockState({
  service,
  booked,
  role,
  today,
  now,
}: BookingBlockInput): BookingBlockState {
  const state = bookingState(service, today, now, role);
  if (state === "cancelled" || state === "past") return state;
  if (booked) return "booked";
  if (state !== "open") return state;
  return role === null ? "signIn" : "book";
}

/**
 * State of a booking in the account's list. Cancelling a service cancels its bookings too: on a cancelled service, a
 * booking reads as cancelled with it, whoever cancelled it first.
 */
export type BookingStatus = "confirmed" | "cancelled" | "serviceCancelled";

export function bookingStatus(booking: MyBooking): BookingStatus {
  if (booking.service.status === "cancelled") return "serviceCancelled";
  return booking.status === "cancelled" ? "cancelled" : "confirmed";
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

/** How many past bookings `/me` shows at first, and how many more each « Voir les plus anciennes » adds. */
const PAST_STEP = 10;

/**
 * The page of past bookings: the `shown` most recent of `total`, from the count the URL asks for (`undefined`: the
 * first step); `more`: the count of the link to the next step, `null` once all are shown.
 */
export function pastPage(
  asked: number | undefined,
  total: number,
): { shown: number; more: number | null } {
  const shown = Math.min(total, Math.max(PAST_STEP, asked ?? PAST_STEP));
  return { shown, more: shown < total ? shown + PAST_STEP : null };
}

/** How many bookings to come the home page names before « Voir les N autres ». */
const UPCOMING_SHOWN = 3;

/** The bookings to come the home page names: the soonest few, or all of them once asked; and how many it leaves out. */
export function upcomingShown<T>(
  upcoming: readonly T[],
  all: boolean,
): { shown: T[]; hidden: number } {
  // Folding away a single booking would take as much room as naming it.
  if (all || upcoming.length <= UPCOMING_SHOWN + 1) return { shown: [...upcoming], hidden: 0 };
  return { shown: upcoming.slice(0, UPCOMING_SHOWN), hidden: upcoming.length - UPCOMING_SHOWN };
}
