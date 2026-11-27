import { api } from "@convex/_generated/api";
import type { QueryClient } from "@tanstack/react-query";
import type { FunctionReturnType } from "convex/server";

import { liveQuery } from "@/live-query";

/** A request of an agent waiting on the consent page; `null` once unknown or expired. Readable by anyone. */
export function authRequestQuery(requestId: string) {
  return liveQuery(api.mcp.getAuthRequest, { requestId });
}

export type AuthRequest = NonNullable<FunctionReturnType<typeof api.mcp.getAuthRequest>>;

/** The agents connected to the signed-in account; empty for a visitor. */
export const connectionsQuery = liveQuery(api.mcp.listConnections, {});

export type Connection = FunctionReturnType<typeof api.mcp.listConnections>[number];

/** The address of the MCP server, to give an agent. */
export const endpointQuery = liveQuery(api.mcp.endpoint, {});

/** Loader step of the account page: what its section on connected agents shows. */
export async function loadConnections(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.ensureQueryData(connectionsQuery),
    queryClient.ensureQueryData(endpointQuery),
  ]);
}
