import type { Restaurant } from "@/features/restaurants/restaurant-query";

const PRICES = { student: 495, staff: 610, external: 990 };

/** The two restaurants as `restaurants.list` answers them, in its order. Free of Vitest: stories import it too. */
export const RESTAURANTS: Restaurant[] = [
  {
    slug: "aristide",
    name: "Aristide",
    description: "Selon les jours, un menu servi sur place ou des plats à emporter.",
    defaultPrices: PRICES,
    modes: ["menu", "items"],
  },
  {
    slug: "pedagogique",
    name: "Restaurant Pédagogique",
    description: "Un menu servi à table, réservé par nombre de couverts.",
    defaultPrices: PRICES,
    modes: ["menu"],
  },
];
