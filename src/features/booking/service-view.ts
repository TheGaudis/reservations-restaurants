import type { IsoDate } from "@/domain/paris";
import { isChangeable } from "@/features/booking/booking-state";
import type { MyBooking } from "@/features/booking/bookings-query";
import type { BookingState } from "@/features/services/service-state";
import type { Service } from "@/features/services/services-query";
import type { Role } from "@/features/session/me";

/**
 * Where the account stands on a service:
 * `booked`: an active booking it can still change; `fixed`: an active booking it no longer can (cutoff, past day);
 * `serviceCancelled`: the staff cancelled the service while the account held a booking on it; `none`: nothing of
 * the account on it, a booking it cancelled itself included.
 */
export type Standing =
  | { kind: "booked"; booking: MyBooking }
  | { kind: "fixed"; booking: MyBooking }
  | { kind: "serviceCancelled"; booking: MyBooking }
  | { kind: "none" };

interface StandingInput {
  service: Pick<Service, "id" | "status">;
  bookings: readonly MyBooking[];
  role: Role | null;
  today: IsoDate;
  now: number;
}

export function standingOf({ service, bookings, role, today, now }: StandingInput): Standing {
  if (role === null) return { kind: "none" };
  const mine = bookings.filter((booking) => booking.service.id === service.id);
  const active = mine.find((booking) => booking.status === "active");
  if (active !== undefined) {
    return isChangeable(active, role, today, now)
      ? { kind: "booked", booking: active }
      : { kind: "fixed", booking: active };
  }
  // Cancelling a service cancels its bookings: the data does not tell whether the account had cancelled its own
  // before. The last one is the one it held most recently.
  const last = mine.at(-1);
  return service.status === "cancelled" && last !== undefined
    ? { kind: "serviceCancelled", booking: last }
    : { kind: "none" };
}

/**
 * What the facts block of a service page says, under its menu or items:
 * `seats`: the seats left of a menu, the portions left of each item; `prices`: the three prices of a seat;
 * `cutoff`: « Réservation jusqu'au … », « … closes depuis le … », or nothing where the page says it elsewhere (the
 * booking of the account, the note of a day closed to it).
 */
export interface Facts {
  seats: boolean;
  prices: boolean;
  cutoff: "until" | "closedSince" | null;
}

/** `state`: `bookingState` for the account; `beforeCutoff`: the closing time is still ahead. */
export function factsOf(
  state: BookingState,
  standing: Standing["kind"],
  beforeCutoff: boolean,
): Facts {
  if (state === "cancelled") return { seats: false, prices: false, cutoff: null };
  if (state === "past") return { seats: false, prices: true, cutoff: null };
  if (standing === "booked" || standing === "fixed") {
    return { seats: state === "open" || state === "full", prices: true, cutoff: null };
  }
  if (state === "closed") return { seats: false, prices: true, cutoff: null };
  // A full service says so in its note, once.
  return {
    seats: state === "open",
    prices: true,
    cutoff: beforeCutoff ? "until" : "closedSince",
  };
}
