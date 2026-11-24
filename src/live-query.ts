import { convexQuery } from "@convex-dev/react-query";
import { queryOptions } from "@tanstack/react-query";
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";

/**
 * Options of a Convex query for a loader (`queryClient.ensureQueryData`) and for a component
 * (`useSuspenseQuery`). The cache's default query function reads it, then the backend pushes every change while
 * a component shows it. Written here once: the adapter's own options type does not pass `exactOptionalPropertyTypes`.
 */
export function liveQuery<Query extends FunctionReference<"query">>(
  query: Query,
  args: FunctionArgs<Query>,
) {
  const { queryKey, staleTime } = convexQuery(query, args);
  return queryOptions<FunctionReturnType<Query>, Error, FunctionReturnType<Query>, typeof queryKey>(
    {
      queryKey,
      ...(staleTime === undefined ? {} : { staleTime }),
    },
  );
}
