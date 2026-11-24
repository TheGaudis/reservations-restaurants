import { api } from "@convex/_generated/api";
import type { FunctionReturnType } from "convex/server";

import type { IsoDate } from "@/domain/paris";
import { liveQuery } from "@/live-query";

/** Services of both restaurants from the day `from` on, in date order. */
export function servicesFromQuery(from: IsoDate) {
  return liveQuery(api.services.list, { from });
}

export type Service = FunctionReturnType<typeof api.services.list>[number];

export type ServiceItem = Extract<Service["detail"], { mode: "items" }>["items"][number];
