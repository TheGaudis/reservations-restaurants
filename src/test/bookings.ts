import type { MyBooking, MyMenuBooking, MyOrder } from "@/features/booking/bookings-query";
import type { ItemsService, Service } from "@/features/services/services-query";

const RESTAURANT_NAMES: Record<string, string> = {
  aristide: "Aristide",
  pedagogique: "Restaurant Pédagogique",
};

interface BookingOptions {
  status?: MyBooking["status"];
  /** Two students and one staff member unless said otherwise. */
  guests?: { students: number; staff: number; externals: number };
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
): MyMenuBooking {
  const seats = guests.students + guests.staff + guests.externals;
  return {
    // Test double: only the backend mints an `Id<"bookings">`, a branded string.
    id: `booking-${service.id}-${status}` as MyBooking["id"],
    status,
    observation,
    total: guests.students * 495 + guests.staff * 610 + guests.externals * 990,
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

function serviceOf(service: Service): MyBooking["service"] {
  return {
    id: service.id,
    restaurant: service.restaurant,
    restaurantName: RESTAURANT_NAMES[service.restaurant] ?? service.restaurant,
    date: service.date,
    status: service.status,
    closesAt: service.closesAt,
  };
}

interface OrderOptions {
  status?: MyBooking["status"];
  observation?: string;
}

/**
 * An order of the signed-in account on the takeaway day `service` of `itemsService()`, as `bookings.mine` answers
 * it: two lasagne with fries and one with salad, 13,50 €.
 */
export function myOrder(
  service: ItemsService,
  { status = "active", observation = "" }: OrderOptions = {},
): MyOrder {
  const [lasagne] = service.detail.items;
  if (lasagne === undefined) throw new Error("The takeaway day has no item");
  const line = (quantity: number, choiceId: string, label: string) => ({
    itemId: lasagne.id,
    name: lasagne.name,
    quantity,
    unitPrice: lasagne.price,
    choices: [label],
    selections: [{ groupId: "filling", choiceIds: [choiceId] }],
  });
  return {
    // Test double: only the backend mints an `Id<"bookings">`, a branded string.
    id: `booking-${service.id}-${status}` as MyBooking["id"],
    status,
    observation,
    total: 3 * lasagne.price,
    detail: { mode: "items", lines: [line(2, "fries", "Frites"), line(1, "salad", "Salade")] },
    service: serviceOf(service),
  };
}
