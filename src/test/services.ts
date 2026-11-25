import type { Service } from "@/features/services/services-query";

// Test doubles: only the backend mints ids, which are branded strings.
const serviceId = (text: string) => text as Service["id"];

const PRICES = { student: 495, staff: 610, external: 990 };

/**
 * A menu service of the Restaurant Pédagogique, on Tuesday 6 October 2026 unless `date` says otherwise: 30 seats,
 * `seatsBooked` taken, bookings closing at 10:00 in Paris (summer time) on its day.
 */
export function menuService(seatsBooked = 22, date = "2026-10-06"): Service {
  return {
    id: serviceId(`service-menu-${date}`),
    restaurant: "pedagogique",
    date,
    theme: "Automne",
    note: "",
    closesAt: Date.parse(`${date}T08:00:00.000Z`),
    status: "open",
    detail: {
      mode: "menu",
      menu: "Velouté de potimarron, suprême de volaille, tarte fine",
      capacity: 30,
      seatsBooked,
      prices: PRICES,
    },
  };
}

/** A menu service of Aristide on Wednesday 7 October 2026, 3 of its 30 seats taken. */
export function aristideService(): Service {
  return {
    ...menuService(3, "2026-10-07"),
    id: serviceId("service-aristide"),
    restaurant: "aristide",
  };
}
