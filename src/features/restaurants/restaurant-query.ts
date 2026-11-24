import { api } from "@convex/_generated/api";
import type { QueryClient } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import type { FunctionReturnType } from "convex/server";

import { liveQuery } from "@/live-query";

export const restaurantsQuery = liveQuery(api.restaurants.list, {});

export type Restaurant = FunctionReturnType<typeof api.restaurants.list>[number];

/** Loader step of a route under `/$restaurant`: preloads the restaurants, and answers 404 for an unknown slug. */
export async function loadRestaurant(queryClient: QueryClient, slug: string): Promise<Restaurant> {
  const restaurants = await queryClient.ensureQueryData(restaurantsQuery);
  const restaurant = restaurants.find((candidate) => candidate.slug === slug);
  if (restaurant === undefined) throw notFound();
  return restaurant;
}
