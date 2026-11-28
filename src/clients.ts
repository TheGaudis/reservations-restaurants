import { ConvexQueryClient } from "@convex-dev/react-query";
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ConvexReactClient } from "convex/react";

import { refusalCode } from "@/refusal";
import { reportError } from "@/telemetry";

// A refusal is an answer of the backend, shown to the person; anything else a query or a mutation threw is a fault.
function reportFault(error: unknown): void {
  if (refusalCode(error) === null) reportError(error);
}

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
    queryCache: new QueryCache({ onError: reportFault }),
    mutationCache: new MutationCache({ onError: reportFault }),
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
