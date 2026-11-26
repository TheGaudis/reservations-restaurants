import { capacityClass, type CapacityClass } from "@/domain/capacity";
import type { IsoDate } from "@/domain/paris";
import type { Service } from "@/features/services/services-query";
import type { Role } from "@/features/session/me";

/**
 * Gauge state of the seats of a service. `null` for a cancelled service: the calendar shows such a day as a day
 * without service.
 */
export function serviceStatus(service: Service): CapacityClass | null {
  if (service.status === "cancelled") return null;
  const { detail } = service;
  if (detail.mode === "menu") return capacityClass(detail.capacity, detail.seatsBooked);
  // A takeaway day without a portion left, or without items yet, takes no order.
  return detail.items.some((item) => item.left > 0) ? "available" : "full";
}

/**
 * Whether a service can be booked now, and why not otherwise:
 * `cancelled` by the staff; `past`: its day is over; `closed`: past its closing time; `full`: no seat left;
 * `open`: « Réserver » is offered.
 */
export type BookingState = "open" | "cancelled" | "past" | "closed" | "full";

/** The closing time stops a visitor and a `user`. Staff and admin still write after it, as the server lets them. */
function isClosedFor(role: Role | null, closesAt: number, now: number): boolean {
  return (role === null || role === "user") && now >= closesAt;
}

/** `role`: of the signed-in account, `null` for a visitor. */
export function bookingState(
  service: Service,
  today: IsoDate,
  now: number,
  role: Role | null = null,
): BookingState {
  if (service.status === "cancelled") return "cancelled";
  if (service.date < today) return "past";
  if (isClosedFor(role, service.closesAt, now)) return "closed";
  return serviceStatus(service) === "full" ? "full" : "open";
}

/**
 * Whether an account can still edit or cancel the booking it holds on a service. Seats left do not matter: the
 * booking already has its own.
 */
export function canChangeBooking(
  service: Pick<Service, "status" | "date" | "closesAt">,
  role: Role,
  today: IsoDate,
  now: number,
): boolean {
  return (
    service.status === "open" && service.date >= today && !isClosedFor(role, service.closesAt, now)
  );
}
