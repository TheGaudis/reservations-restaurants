import { api } from "@convex/_generated/api";
import type { FunctionReturnType } from "convex/server";

import type { IsoDate } from "@/domain/paris";
import { liveQuery } from "@/live-query";

/** Services of both restaurants from the day `from` on, in date order. */
export function servicesFromQuery(from: IsoDate) {
  return liveQuery(api.services.list, { from });
}

/** The service of a restaurant on a day; `null` when it does not open that day. */
export function serviceQuery(restaurant: string, date: IsoDate) {
  return liveQuery(api.services.get, { restaurant, date });
}

export type Service = FunctionReturnType<typeof api.services.list>[number];

/** Services of both restaurants from the day `from` to the day `to`, both included, in date order. */
export function servicesBetweenQuery(from: IsoDate, to: IsoDate) {
  return liveQuery(api.services.list, { from, to });
}

type MenuDetail = Extract<Service["detail"], { mode: "menu" }>;
type ItemsDetail = Extract<Service["detail"], { mode: "items" }>;

/** A day of one menu eaten on site, booked by the seat. */
export type MenuService = Omit<Service, "detail"> & { detail: MenuDetail };

/** A takeaway day: items sold by the portion. */
export type ItemsService = Omit<Service, "detail"> & { detail: ItemsDetail };

/** An item of a takeaway day, with the portions it has left. */
export type PublicItem = ItemsDetail["items"][number];

export function isMenuService(service: Service): service is MenuService {
  return service.detail.mode === "menu";
}

export function isItemsService(service: Service): service is ItemsService {
  return service.detail.mode === "items";
}
