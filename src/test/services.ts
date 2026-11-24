import type { Service } from "@/features/services/services-query";

// Test doubles: only the backend mints ids, which are branded strings.
const serviceId = (text: string) => text as Service["id"];
type Item = Extract<Service["detail"], { mode: "items" }>["items"][number];
const itemId = (text: string) => text as Item["id"];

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

/** An items service of Aristide on Wednesday 7 October 2026: one dish available, one almost gone, one sold out. */
export function itemsService(): Service {
  return {
    id: serviceId("service-items"),
    restaurant: "aristide",
    date: "2026-10-07",
    theme: "",
    note: "Retrait entre 12 h et 13 h.",
    closesAt: Date.parse("2026-10-07T08:00:00.000Z"),
    status: "open",
    detail: {
      mode: "items",
      items: [
        {
          id: itemId("item-bowl"),
          name: "Bowl",
          price: 600,
          legacyVoucher: false,
          stock: 15,
          booked: 0,
          optionGroups: [],
        },
        {
          id: itemId("item-lasagnes"),
          name: "Lasagnes",
          price: 450,
          legacyVoucher: false,
          stock: 20,
          booked: 14,
          optionGroups: [],
        },
        {
          id: itemId("item-tarte"),
          name: "Tarte au citron",
          price: 250,
          legacyVoucher: false,
          stock: 12,
          booked: 12,
          optionGroups: [],
        },
      ],
    },
  };
}
