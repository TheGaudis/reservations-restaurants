import type { MyBooking } from "@/features/booking/bookings-query";
import type { Service } from "@/features/services/services-query";

const RESTAURANT_NAMES: Record<string, string> = {
  aristide: "Aristide",
  pedagogique: "Restaurant Pédagogique",
};

interface BookingOptions {
  status?: MyBooking["status"];
  /** Two students and one staff member unless said otherwise; `null`: imported with its seats only. */
  guests?: { students: number; staff: number; externals: number } | null;
  observation?: string;
}

/**
 * A booking of the signed-in account on `service`, as `bookings.mine` answers it: 3 seats for 16,00 € at the prices
 * of the test services.
 */
export function myBooking(
  service: Service,
  {
    status = "active",
    guests = { students: 2, staff: 1, externals: 0 },
    observation = "",
  }: BookingOptions = {},
): MyBooking {
  const seats = guests === null ? 4 : guests.students + guests.staff + guests.externals;
  return {
    // Test double: only the backend mints an `Id<"bookings">`, a branded string.
    id: `booking-${service.id}-${status}` as MyBooking["id"],
    status,
    observation,
    total:
      guests === null ? null : guests.students * 495 + guests.staff * 610 + guests.externals * 990,
    detail: { mode: "menu", seats, guests },
    service: {
      id: service.id,
      restaurant: service.restaurant,
      restaurantName: RESTAURANT_NAMES[service.restaurant] ?? service.restaurant,
      date: service.date,
      status: service.status,
      closesAt: service.closesAt,
    },
  };
}
