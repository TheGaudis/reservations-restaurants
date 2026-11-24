import { api } from "@convex/_generated/api";
import type { FunctionReturnType } from "convex/server";

import type { IsoDate } from "@/domain/paris";
import { liveQuery } from "@/live-query";

/** Services of both restaurants from the day `from` on, in date order. */
export function servicesFromQuery(from: IsoDate) {
  return liveQuery(api.services.list, { from });
}

/** Services of one restaurant from the day `from` to the day `to`: what a calendar shows. */
export function servicesBetweenQuery(restaurant: string, from: IsoDate, to: IsoDate) {
  return liveQuery(api.services.list, { restaurant, from, to });
}

/** The service of a restaurant on a day; `null` when it does not open that day. */
export function serviceQuery(restaurant: string, date: IsoDate) {
  return liveQuery(api.services.get, { restaurant, date });
}

export type Service = FunctionReturnType<typeof api.services.list>[number];

export type ServiceItem = Extract<Service["detail"], { mode: "items" }>["items"][number];
