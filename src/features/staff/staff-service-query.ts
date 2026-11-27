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

/** What a draft still lacks before it can be published. */
export type MissingPart = StaffService["missing"][number];

/** The days staff browse from `from` on, up to `to` when given, drafts included, in date order. */
export function staffDaysQuery(from: IsoDate, to?: IsoDate) {
  return liveQuery(api.services.staffList, to === undefined ? { from } : { from, to });
}

/** A day of the staff list: what the public reads of it, with the drafts. */
export type StaffListDay = FunctionReturnType<typeof api.services.staffList>[number];

/**
 * Loader steps of a staff page preload a staff query for a staff account only. Links preload on intent, so a
 * visitor or a user runs them too: for them they do nothing, and the page's guard says why. A failure is left to
 * the page, which reads the same query.
 */
async function isStaffSession(queryClient: QueryClient): Promise<boolean> {
  const me = await queryClient.ensureQueryData(meQuery);
  return me !== null && hasRole(me.role, "staff");
}

/** Loader step: the staff view of a service. */
export async function loadStaffService(
  queryClient: QueryClient,
  restaurant: string,
  date: IsoDate,
): Promise<void> {
  if (!(await isStaffSession(queryClient))) return;
  try {
    await queryClient.ensureQueryData(staffServiceQuery(restaurant, date));
  } catch {
    // Read again by the page.
  }
}

/**
 * Loader step: the staff list of days from `from` on, up to `to` when given; `null` for someone who is not staff,
 * or on a failure.
 */
export async function loadStaffDays(
  queryClient: QueryClient,
  from: IsoDate,
  to?: IsoDate,
): Promise<StaffListDay[] | null> {
  if (!(await isStaffSession(queryClient))) return null;
  try {
    return await queryClient.ensureQueryData(staffDaysQuery(from, to));
  } catch {
    // Read again by the page.
    return null;
  }
}

/** The accounts whose name or address contains `text`, for the form that attaches a booking to one. */
export function accountSearchQuery(text: string) {
  return liveQuery(api.staffBookings.searchAccounts, { text });
}

/** An order of a takeaway day as staff see it: its person, lines with their choices, remark and amount. */
export type StaffOrder = ItemsStaffService["bookings"][number];

/** The staff and admin accounts that can follow a day, by name, for the picker of a day's followers. */
export const staffAccountsQuery = liveQuery(api.services.staffAccounts, {});

export type StaffAccount = FunctionReturnType<typeof api.services.staffAccounts>[number];

/** Loader step: the accounts the page of a day offers as followers. */
export async function loadStaffAccounts(queryClient: QueryClient): Promise<void> {
  if (!(await isStaffSession(queryClient))) return;
  try {
    await queryClient.ensureQueryData(staffAccountsQuery);
  } catch {
    // Read again by the page.
  }
}

/** The takeaway days of `restaurant` before `date` whose items can be copied, the latest first. */
export function copySourcesQuery(restaurant: string, date: IsoDate) {
  return liveQuery(api.items.copySources, { restaurant, date });
}

export type CopySource = FunctionReturnType<typeof api.items.copySources>[number];

/** Loader step: the days whose items the page « Reprendre les plats d'un jour précédent » offers. */
export async function loadCopySources(
  queryClient: QueryClient,
  restaurant: string,
  date: IsoDate,
): Promise<void> {
  if (!(await isStaffSession(queryClient))) return;
  try {
    await queryClient.ensureQueryData(copySourcesQuery(restaurant, date));
  } catch {
    // Read again by the page.
  }
}
