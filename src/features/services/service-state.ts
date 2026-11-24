import { capacityClass, type CapacityClass } from "@/domain/capacity";
import type { IsoDate } from "@/domain/paris";
import type { Service } from "@/features/services/services-query";

/**
 * Gauge state of a service as a whole: the seats of a menu, or the portions of every item added up. `null` for a
 * cancelled service and for one that has no item yet: the calendar shows such a day as a day without service.
 */
export function serviceStatus(service: Service): CapacityClass | null {
  if (service.status === "cancelled") return null;
  const { detail } = service;
  if (detail.mode === "menu") return capacityClass(detail.capacity, detail.seatsBooked);
  if (detail.items.length === 0) return null;
  const stock = detail.items.reduce((sum, item) => sum + item.stock, 0);
  const booked = detail.items.reduce((sum, item) => sum + Math.min(item.booked, item.stock), 0);
  return capacityClass(stock, booked);
}

/**
 * Whether a service can be booked now, and why not otherwise:
 * `cancelled` by the staff; `past`: its day is over; `closed`: past its closing time; `empty`: no item to order;
 * `full`: no seat or portion left; `open`: « Réserver » is offered.
 */
export type BookingState = "open" | "cancelled" | "past" | "closed" | "empty" | "full";

export function bookingState(service: Service, today: IsoDate, now: number): BookingState {
  if (service.status === "cancelled") return "cancelled";
  if (service.date < today) return "past";
  if (now >= service.closesAt) return "closed";
  const status = serviceStatus(service);
  if (status === null) return "empty";
  return status === "full" ? "full" : "open";
}
