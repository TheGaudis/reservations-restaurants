import type { QueryClient } from "@tanstack/react-query";

import type { IsoDate } from "@/domain/paris";
import { myBookingsQuery, type MyBooking } from "@/features/booking/bookings-query";
import {
  calendarCells,
  shownServicesQuery,
  type CalendarSearch,
} from "@/features/calendar/calendar-search";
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
    allowedModes: ["menu", "items"],
    defaultPrices: PRICES,
  },
  {
    slug: "pedagogique",
    name: "Restaurant Pédagogique",
    description: "Un menu servi à table, réservé par nombre de couverts.",
    allowedModes: ["menu"],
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
    notifyNewDays: false,
  };
}

interface ShownCalendar {
  /** Day of the route; today on the page of the restaurant itself. */
  selected: IsoDate;
  view?: CalendarSearch["view"];
  period?: IsoDate;
}

/**
 * Fills what a calendar page of `restaurant` preloads: its services on the days of the week or month shown, and
 * its service of the selected day. A test fills each state of the calendar it navigates to.
 */
export function fillCalendar(
  queryClient: QueryClient,
  restaurant: string,
  services: readonly Service[],
  { selected, view = "week", period }: ShownCalendar,
): void {
  const search = { view, period };
  const days = new Set(calendarCells(search, selected).map((cell) => cell.iso));
  const own = services.filter((service) => service.restaurant === restaurant);
  queryClient.setQueryData(
    shownServicesQuery(restaurant, search, selected).queryKey,
    own.filter((service) => days.has(service.date)),
  );
  queryClient.setQueryData(
    serviceQuery(restaurant, selected).queryKey,
    own.find((service) => service.date === selected) ?? null,
  );
}

/**
 * A query cache holding what the routes preload: who is signed in (`null`: nobody), the restaurants, the services
 * from `TODAY` on, the calendar of each restaurant on `TODAY`, and the bookings of the account when someone is
 * signed in. A test that renders a route which reads « today » freezes the clock at `TEST_NOW`.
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
  for (const restaurant of RESTAURANTS) {
    fillCalendar(queryClient, restaurant.slug, services, { selected: TODAY });
  }
  return queryClient;
}
