import { api } from "@convex/_generated/api";
import type { QueryClient } from "@tanstack/react-query";
import type { FunctionReturnType } from "convex/server";

import type { IsoDate } from "@/domain/paris";
import { hasRole, meQuery } from "@/features/session/me";
import { liveQuery } from "@/live-query";

/** A service as staff see it, with its bookings and their totals; `null` when the restaurant does not open that day. */
export function staffServiceQuery(restaurant: string, date: IsoDate) {
  return liveQuery(api.services.forStaff, { restaurant, date });
}

export type StaffService = NonNullable<FunctionReturnType<typeof api.services.forStaff>>;

/** A `menu` service as staff see it: seats, tiers and bookings of seats. */
export type MenuStaffService = Extract<StaffService, { detail: { mode: "menu" } }>;

/** A takeaway day as staff see it: items with what is ordered, and the orders. */
export type ItemsStaffService = Extract<StaffService, { detail: { mode: "items" } }>;

export type StaffBooking = MenuStaffService["bookings"][number];

export type StaffItem = ItemsStaffService["detail"]["items"][number];

export function isMenuStaffService(service: StaffService): service is MenuStaffService {
  return service.detail.mode === "menu";
}

/**
 * Loader step of a staff page: preloads the staff view of a service for a staff account only. Links preload on
 * intent, so a visitor or a user runs this too: for them it does nothing, and the page's guard says why. A failure is
 * left to the page, which reads the same query.
 */
export async function loadStaffService(
  queryClient: QueryClient,
  restaurant: string,
  date: IsoDate,
): Promise<void> {
  const me = await queryClient.ensureQueryData(meQuery);
  if (me === null || !hasRole(me.role, "staff")) return;
  try {
    await queryClient.ensureQueryData(staffServiceQuery(restaurant, date));
  } catch {
    // Read again by the page.
  }
}

/** The accounts whose name or address contains `text`, for the form that attaches a booking to one. */
export function accountSearchQuery(text: string) {
  return liveQuery(api.staffBookings.searchAccounts, { text });
}

/** An order of a takeaway day as staff see it: its person, lines with their choices, remark and amount. */
export type StaffOrder = ItemsStaffService["bookings"][number];
