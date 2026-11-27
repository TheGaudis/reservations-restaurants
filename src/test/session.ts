import type { QueryClient } from "@tanstack/react-query";

import { addDays } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import { myBookingsQuery, type MyBooking } from "@/features/booking/bookings-query";
import { connectionsQuery, endpointQuery } from "@/features/connect/connect-query";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import {
  serviceQuery,
  servicesBetweenQuery,
  servicesFromQuery,
  type Service,
} from "@/features/services/services-query";
import { meQuery, type Me, type Role } from "@/features/session/me";
import { monthRange, stripRange, weeksRange } from "@/features/staff/browse";
import {
  staffAccountsQuery,
  staffDaysQuery,
  type StaffListDay,
} from "@/features/staff/staff-service-query";
import { account } from "@/test/accounts";
import { TODAY } from "@/test/clock";
import { MCP_ENDPOINT } from "@/test/connect";
import { testQueryClient } from "@/test/render";
import { RESTAURANTS } from "@/test/restaurants";
import { STAFF_ACCOUNTS, staffDay } from "@/test/staff-services";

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
 * from `TODAY` on and of the year before, the page of each of `services`, the bookings of the account when someone is
 * signed in, no connected agent, and for staff the same days as the staff list (`withDrafts` adds drafts to it). A test that renders a route which reads « today » freezes the clock at `TEST_NOW`.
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
  queryClient.setQueryData(connectionsQuery.queryKey, []);
  queryClient.setQueryData(endpointQuery.queryKey, MCP_ENDPOINT);
  const coming = services.filter((service) => service.date >= TODAY);
  queryClient.setQueryData(servicesFromQuery(TODAY).queryKey, coming);
  if (who === "staff" || who === "admin") {
    fillStaffDays(
      queryClient,
      coming.map((service) => staffDay(service)),
    );
    queryClient.setQueryData(staffAccountsQuery.queryKey, STAFF_ACCOUNTS);
  }
  // The year before today, whose menus a draft can take again.
  queryClient.setQueryData(
    servicesBetweenQuery(addDays(TODAY, -365), addDays(TODAY, -1)).queryKey,
    services.filter((service) => service.date < TODAY),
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

/**
 * Fills the staff list of days with `days` (in date order) as the staff pages read it: from `TODAY` on, the four weeks
 * of the strip around today and around each of them, the weeks of the planning list and the month of today.
 */
export function fillStaffDays(queryClient: QueryClient, days: StaffListDay[]): QueryClient {
  const between = (range: { from: IsoDate; to: IsoDate }) =>
    queryClient.setQueryData(
      staffDaysQuery(range.from, range.to).queryKey,
      days.filter((day) => day.date >= range.from && day.date <= range.to),
    );
  queryClient.setQueryData(
    staffDaysQuery(TODAY).queryKey,
    days.filter((day) => day.date >= TODAY),
  );
  for (const date of new Set([TODAY, ...days.map((day) => day.date)])) between(stripRange(date));
  between(weeksRange({}, TODAY));
  between(monthRange(TODAY));
  return queryClient;
}

/** Adds `drafts` to the staff list of days of `queryClient`, in date order. */
export function withDrafts(queryClient: QueryClient, drafts: StaffListDay[]): QueryClient {
  const days = queryClient.getQueryData(staffDaysQuery(TODAY).queryKey) ?? [];
  return fillStaffDays(
    queryClient,
    [...days, ...drafts].toSorted((a, b) => a.date.localeCompare(b.date)),
  );
}
