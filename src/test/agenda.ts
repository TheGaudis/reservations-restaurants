import type { MyBooking } from "@/features/booking/bookings-query";
import type { AgendaEntry, Offer } from "@/features/services/agenda";
import type { Service } from "@/features/services/services-query";

const NAMES: Record<string, string> = {
  aristide: "Aristide",
  pedagogique: "Restaurant Pédagogique",
};

/** `service` as the agenda of the home page draws it, offering `offer`. Free of Vitest: stories import it too. */
export function agendaEntry(
  service: Service,
  offer: Offer,
  booking: MyBooking | undefined = undefined,
): AgendaEntry {
  return {
    service,
    restaurantName: NAMES[service.restaurant] ?? service.restaurant,
    offer,
    booking,
  };
}
