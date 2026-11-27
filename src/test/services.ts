import type {
  ItemsService,
  MenuService,
  PublicItem,
  Service,
} from "@/features/services/services-query";

// Test doubles: only the backend mints ids, which are branded strings.
const serviceId = (text: string) => text as Service["id"];

const PRICES = { student: 495, staff: 610, external: 990 };

/**
 * A menu service of the Restaurant Pédagogique, on Tuesday 6 October 2026 unless `date` says otherwise: 30 seats,
 * `seatsBooked` taken, bookings closing at 10:00 in Paris (summer time) on its day.
 */
export function menuService(seatsBooked = 22, date = "2026-10-06"): MenuService {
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
export function aristideService(): MenuService {
  return {
    ...menuService(3, "2026-10-07"),
    id: serviceId("service-aristide"),
    restaurant: "aristide",
  };
}

const itemId = (text: string) => text as PublicItem["id"];

/** « Garniture » of the lasagne: one choice required. */
export const FILLING = {
  id: "filling",
  label: "Garniture",
  min: 1,
  max: 1,
  choices: [
    { id: "fries", label: "Frites" },
    { id: "salad", label: "Salade" },
  ],
};

/** An item of a takeaway day as the public queries answer it. */
export function publicItem(
  name: string,
  { price = 450, left = 10, optionGroups = [] }: Partial<Omit<PublicItem, "id" | "name">> = {},
): PublicItem {
  return { id: itemId(`item-${name}`), name, price, left, optionGroups };
}

/**
 * A takeaway day of Aristide on Thursday 8 October 2026 unless `date` says otherwise, closing at 10:00 in Paris on
 * its day: lasagne with a choice of filling and 3 left, a bowl sold out, a cookie.
 */
export function itemsService(
  date = "2026-10-08",
  items: PublicItem[] = [
    publicItem("Lasagnes", { left: 3, optionGroups: [FILLING] }),
    publicItem("Bowl végétarien", { price: 550, left: 0 }),
    publicItem("Cookie", { price: 150, left: 20 }),
  ],
): ItemsService {
  return {
    id: serviceId(`service-items-${date}`),
    restaurant: "aristide",
    date,
    theme: "",
    note: "Retrait au comptoir à partir de 11 h 45",
    closesAt: Date.parse(`${date}T08:00:00.000Z`),
    status: "open",
    detail: { mode: "items", items },
  };
}
