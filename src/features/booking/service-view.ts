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
 * `seats`: the seats left of a menu, the portions left of each item; `prices`: the three prices of a seat (`all`),
 * the account's own alone (`own`), or none; `cutoff`: « Réservation jusqu'au … », « … closes depuis le … », or
 * nothing where the page says it elsewhere (the ticket of the account, the note of a day closed to it).
 */
export interface Facts {
  seats: boolean;
  prices: "all" | "own" | null;
  cutoff: "until" | "closedSince" | null;
}

/** `state`: `bookingState` for the account; `beforeCutoff`: the closing time is still ahead. */
export function factsOf(
  state: BookingState,
  standing: Standing["kind"],
  beforeCutoff: boolean,
): Facts {
  if (state === "cancelled") return { seats: false, prices: null, cutoff: null };
  // The ticket of a booking says its seats, its amount and its cutoff: what others pay or find left is noise.
  if (standing === "booked" || standing === "fixed") {
    return { seats: false, prices: "own", cutoff: null };
  }
  if (state === "past" || state === "closed") return { seats: false, prices: "all", cutoff: null };
  // A full service says so in its note, once.
  return {
    seats: state === "open",
    prices: "all",
    cutoff: beforeCutoff ? "until" : "closedSince",
  };
}

/**
 * What the ticket above a service page shows of the account's booking: `booked`, which it can still change; `fixed`,
 * which it no longer can; `serviceCancelled`, cancelled by the staff with the service; `cancelled`, which the account
 * just cancelled on this page.
 */
export type TicketKind = "booked" | "fixed" | "serviceCancelled" | "cancelled";

export interface Ticket {
  kind: TicketKind;
  booking: MyBooking;
}

/**
 * The ticket of the page, or none. A booking the account cancelled itself shows only while the page where it did
 * stays open (`justCancelled`): on a later visit the page is like any other.
 */
export function ticketOf(
  standing: Standing,
  bookings: readonly MyBooking[],
  serviceId: Service["id"],
  justCancelled: boolean,
): Ticket | null {
  if (standing.kind !== "none") return { kind: standing.kind, booking: standing.booking };
  if (!justCancelled) return null;
  const cancelled = bookings.findLast(
    (booking) => booking.service.id === serviceId && booking.status === "cancelled",
  );
  return cancelled === undefined ? null : { kind: "cancelled", booking: cancelled };
}

/** What the account last did on this page while it stays open; each success replaces the one before. */
export type LastAct = "booked" | "updated" | "cancelled" | null;

/** One act of the page as its mutation reports it: whether it succeeded, and when it was sent. */
interface Act {
  act: Exclude<LastAct, null>;
  succeeded: boolean;
  at: number;
}

/** The act that succeeded last. */
export function lastActOf(acts: readonly Act[]): LastAct {
  let last: Act | null = null;
  for (const act of acts) {
    if (act.succeeded && (last === null || act.at > last.at)) last = act;
  }
  return last === null ? null : last.act;
}

/** `ticket` in the search of a service page: the account folded or unfolded its ticket. */
type TicketChoice = "open" | "closed";

interface TicketOpenInput {
  kind: TicketKind;
  chosen: TicketChoice | undefined;
  /** `change` in the search: the account is changing its booking, whose form is in the ticket. */
  changing: boolean;
  lastAct: LastAct;
  /** The day of the service is over. */
  pastDay: boolean;
}

/**
 * Whether the ticket is unfolded. Folded, it is one line. It opens on its own where it is what the page has to say:
 * right after an act (it is the confirmation), while the booking changes, and where the account must read it: a
 * service cancelled under it, a booking it cancelled, a booking past its cutoff that only the team can still change
 * (until its day is over). Otherwise the account's choice, folded by default.
 */
export function ticketOpen({ kind, chosen, changing, lastAct, pastDay }: TicketOpenInput): boolean {
  if (changing) return true;
  if (chosen !== undefined) return chosen === "open";
  if (lastAct !== null) return true;
  switch (kind) {
    case "booked": {
      return false;
    }
    case "fixed": {
      return !pastDay;
    }
    case "serviceCancelled":
    case "cancelled": {
      return true;
    }
  }
}
