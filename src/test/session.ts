import type { QueryClient } from "@tanstack/react-query";

import type { IsoDate } from "@/domain/paris";
import { myBookingsQuery, type MyBooking } from "@/features/booking/bookings-query";
import { restaurantsQuery, type Restaurant } from "@/features/restaurants/restaurant-query";
import { serviceQuery, servicesFromQuery, type Service } from "@/features/services/services-query";
import { meQuery, type Me, type Role } from "@/features/session/me";
import { TODAY } from "@/test/clock";
import { testQueryClient } from "@/test/render";

const PRICES = { student: 495, staff: 610, external: 990 };

const RESTAURANTS: Restaurant[] = [
  {
    slug: "aristide",
    name: "Aristide",
    description: "Selon les jours, un menu servi sur place ou des plats à emporter.",
    defaultPrices: PRICES,
  },
  {
    slug: "pedagogique",
    name: "Restaurant Pédagogique",
    description: "Un menu servi à table, réservé par nombre de couverts.",
    defaultPrices: PRICES,
  },
];

/** An account as `users.me` answers it. */
function account(role: Role): Me {
  return {
    // Test double: only the backend mints an `Id<"users">`, a branded string.
    id: `${role}-id` as Me["id"],
    name: "Camille Martin",
    email: `${role}@example.test`,
    className: "2 MHR",
    role,
    tier: "student",
  };
}

/** Fills what the page of a service preloads: `service`, or `null` for a day without one. */
export function fillService(
  queryClient: QueryClient,
  restaurant: string,
  date: IsoDate,
  service: Service | null,
): void {
  queryClient.setQueryData(serviceQuery(restaurant, date).queryKey, service);
}

/**
 * A query cache holding what the routes preload: who is signed in (`null`: nobody), the restaurants, the services
 * from `TODAY` on, the page of each of `services`, and the bookings of the account when someone is signed in. A test that renders a route which reads « today » freezes the clock at `TEST_NOW`.
 */
export function sessionCache(
  who: Role | null,
  services: Service[] = [],
  bookings: MyBooking[] = [],
): QueryClient {
  const queryClient = testQueryClient();
  queryClient.setQueryData(meQuery.queryKey, who === null ? null : account(who));
  queryClient.setQueryData(restaurantsQuery.queryKey, RESTAURANTS);
  if (who !== null) queryClient.setQueryData(myBookingsQuery.queryKey, bookings);
  queryClient.setQueryData(
    servicesFromQuery(TODAY).queryKey,
    services.filter((service) => service.date >= TODAY),
  );
  for (const service of services) {
    fillService(queryClient, service.restaurant, service.date, service);
  }
  return queryClient;
}

/** Changes the signed-in account of `queryClient`, as `users.me` would answer after a profile change. */
export function patchMe(queryClient: QueryClient, patch: Partial<Me>): QueryClient {
  queryClient.setQueryData(meQuery.queryKey, (me) => (me ? { ...me, ...patch } : me));
  return queryClient;
}
