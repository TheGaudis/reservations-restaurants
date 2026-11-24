import { ConvexQueryClient } from "@convex-dev/react-query";
import { QueryClient } from "@tanstack/react-query";
import { ConvexReactClient } from "convex/react";

/** What the app talks to the backend with: the Convex connection, and the query cache it feeds. */
export interface Clients {
  convex: ConvexReactClient;
  queryClient: QueryClient;
}

/**
 * Clients of the running app. A query read through `convexQuery` stays subscribed while a component shows it:
 * the backend pushes every change, so nothing is refetched or polled.
 */
export function connectClients(convexUrl: string): Clients {
  const convex = new ConvexReactClient(convexUrl);
  const convexQueryClient = new ConvexQueryClient(convex);
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        queryKeyHashFn: convexQueryClient.hashFn(),
        queryFn: convexQueryClient.queryFn(),
      },
    },
  });
  convexQueryClient.connect(queryClient);
  return { convex, queryClient };
}
