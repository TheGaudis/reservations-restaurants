import type { Service } from "@/features/services/services-query";
import type { Account } from "@/features/staff/staff-booking-rules";
import type { StaffBooking, StaffService } from "@/features/staff/staff-service-query";

// Test doubles: only the backend mints ids, which are branded strings. Free of Vitest: stories import them too.
const bookingId = (text: string) => text as StaffBooking["id"];
const accountId = (text: string) => text as NonNullable<StaffBooking["accountId"]>;

const PRICES = { student: 495, staff: 610, external: 990 };

interface BookingOptions {
  /** A name typed by staff, without an account. */
  typed?: boolean;
  className?: string | null;
  guests?: StaffBooking["guests"];
  observation?: string;
  status?: StaffBooking["status"];
}

/** A booking as `services.forStaff` lists it: one student unless said otherwise. */
export function staffBooking(
  name: string | null,
  {
    className = "2 MHR",
    guests = { students: 1, staff: 0, externals: 0 },
    observation = "",
    status = "active",
    typed = false,
  }: BookingOptions = {},
): StaffBooking {
  return {
    id: bookingId(`booking-${name ?? "removed"}-${status}`),
    status,
    accountId: typed ? null : accountId(`account-${name ?? "removed"}`),
    name,
    className,
    observation,
    seats: guests.students + guests.staff + guests.externals,
    guests,
    total:
      guests.students * PRICES.student +
      guests.staff * PRICES.staff +
      guests.externals * PRICES.external,
  };
}

/** A few bookings of a service in the dining room: an observation, guests of each tier, one cancelled. */
export const SAMPLE_BOOKINGS: StaffBooking[] = [
  staffBooking("Alex Durand", { className: null, guests: { students: 0, staff: 2, externals: 0 } }),
  staffBooking("Bruno Leroy", {
    status: "cancelled",
    guests: { students: 4, staff: 0, externals: 0 },
  }),
  staffBooking("Émile Roux", { observation: "Allergie aux noix" }),
  staffBooking("Zoé Petit", {
    className: "1 CAP",
    guests: { students: 1, staff: 0, externals: 2 },
    observation: "Sans gluten pour les deux invités",
  }),
];

/**
 * What `services.forStaff` answers for `service` (a public one from `@/test/services`) with `bookings`: the totals
 * are those of the active ones.
 */
export function staffService(
  service: Service,
  bookings: StaffBooking[] = SAMPLE_BOOKINGS,
): StaffService {
  const active = bookings.filter((booking) => booking.status === "active");
  const sum = (count: (booking: StaffBooking) => number) =>
    active.reduce((total, booking) => total + count(booking), 0);
  return {
    id: service.id,
    restaurant: service.restaurant,
    date: service.date,
    theme: service.theme,
    note: service.note,
    closesAt: service.closesAt,
    status: service.status,
    detail: {
      mode: "menu",
      menu: service.detail.menu,
      capacity: service.detail.capacity,
      prices: service.detail.prices,
    },
    totals: {
      bookings: active.length,
      seats: sum((booking) => booking.seats),
      guests: {
        students: sum((booking) => booking.guests.students),
        staff: sum((booking) => booking.guests.staff),
        externals: sum((booking) => booking.guests.externals),
      },
      observations: active.filter((booking) => booking.observation !== "").length,
    },
    bookings,
  };
}

/** Accounts as `staffBookings.searchAccounts` lists them, by name. */
export const SAMPLE_ACCOUNTS: Account[] = [
  {
    id: accountId("account-Camille Martin"),
    name: "Camille Martin",
    className: "2 MHR",
    email: "camille.martin@lycee.example",
  },
  {
    id: accountId("account-Camille Roux"),
    name: "Camille Roux",
    className: null,
    email: "c.roux@lycee.example",
  },
];
