import { PostHog } from "@posthog/convex";
import type { GenericActionCtx, GenericDataModel, Scheduler } from "convex/server";
import { v } from "convex/values";

import { components } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { env } from "./_generated/server.js";

/** What an event may carry: figures and codes, never a name, a class, an address or an observation. */
type Properties = Record<string, string | number | boolean>;

/**
 * The PostHog component, off while the deployment has no `POSTHOG_PROJECT_TOKEN`. Feature flags are read
 * through it too (`isFeatureEnabled`, which needs `POSTHOG_PERSONAL_API_KEY`).
 */
export function posthog(): PostHog {
  return new PostHog(components.posthog, { disabled: (env.POSTHOG_PROJECT_TOKEN ?? "") === "" });
}

/**
 * Argument of a mutation that records an event: the id of the PostHog session of the browser, which ties the
 * event to the visit and its recording. `null` from a browser that measures nothing (measurement refused, PostHog
 * blocked or not configured): the backend then records nothing either. A tool of an agent passes `agentSession`.
 */
export const telemetrySession = v.union(v.string(), v.null());

// What PostHog and `agentSession` produce. Anything else is not a session id and is treated as none.
const SESSION_ID = /^[\w-]{1,100}$/;

/** Where a call comes from: a screen of the site, or a tool of a connected agent. */
export type Via = "site" | "agent";

/**
 * Records that the caller did `event`, under the id the site identifies the account with. Sent after the mutation
 * commits, and not at all when it fails. A call from the site without a session records nothing.
 */
export async function track(
  ctx: { scheduler: Scheduler; user: { _id: Id<"users"> }; via: Via },
  event: string,
  properties: Properties,
  session: string | null,
): Promise<void> {
  const sessionId = session !== null && SESSION_ID.test(session) ? session : null;
  if (ctx.via === "site" && sessionId === null) return;
  await posthog().capture(ctx, {
    distinctId: ctx.user._id,
    event,
    properties: {
      ...properties,
      via: ctx.via,
      ...(sessionId === null ? {} : { $session_id: sessionId }),
    },
  });
}

/** The connection of an agent, as the MCP component hands it to a tool. */
type Connection = { userId: string; connectionId: string; clientId?: string };

type ToolCtx = Pick<GenericActionCtx<GenericDataModel>, "scheduler" | "runQuery">;

/**
 * The session the calls of an agent are grouped in: one per connection and per day (UTC), since the endpoint is
 * stateless and a connection lasts for months. A hash, so that the id of the connection stays here.
 */
export async function agentSession(connection: { connectionId: string }): Promise<string> {
  const day = new Date().toISOString().slice(0, 10);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${connection.connectionId}:${day}`),
  );
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0"));
  return `ses_${hex.join("").slice(0, 32)}`;
}

/** How a call of a tool ended: done, refused by a rule of the app (its `code`), or failed unexpectedly. */
export type ToolOutcome =
  | { kind: "done" }
  | { kind: "refused"; code: string }
  | { kind: "failed"; error: unknown };

/** The server as PostHog names it; `mcp.ts` announces the same to the agents. */
export const MCP_SERVER = { name: "reservations", version: "1.0.0" };

/**
 * Records a call of a tool as PostHog's MCP Analytics reads it (`$mcp_tool_call`): which tool, how long, and how
 * it ended. Never the arguments nor the result, which hold names and observations. An unexpected failure is also
 * reported as an error.
 */
export async function toolCalled(
  ctx: ToolCtx,
  connection: Connection,
  call: { tool: string; startedAt: number; outcome: ToolOutcome },
): Promise<void> {
  const client = posthog();
  const { tool, startedAt, outcome } = call;
  const sessionId = await agentSession(connection);
  const registered =
    connection.clientId === undefined
      ? null
      : await ctx.runQuery(components.mcp.clients.get, { clientId: connection.clientId });
  const failure: Properties =
    outcome.kind === "done"
      ? {}
      : outcome.kind === "refused"
        ? {
            $mcp_error_type: outcome.code,
            $mcp_error_message: `Refused by the app: ${outcome.code}`,
          }
        : {
            $mcp_error_type: "internal",
            $mcp_error_message: `Failed: ${errorName(outcome.error)}`,
          };
  await client.capture(ctx, {
    distinctId: connection.userId,
    event: "$mcp_tool_call",
    timestamp: new Date(startedAt),
    properties: {
      $mcp_source: "posthog_mcp_analytics",
      $session_id: sessionId,
      $mcp_server_name: MCP_SERVER.name,
      $mcp_server_version: MCP_SERVER.version,
      $mcp_tool_name: tool,
      $mcp_is_error: outcome.kind !== "done",
      $mcp_duration_ms: Date.now() - startedAt,
      // Announced by the client itself when it registered; a key made by an operator has none.
      $mcp_client_name: registered?.clientName ?? (registered === null ? "api-key" : "unnamed"),
      ...failure,
    },
  });
  if (outcome.kind === "failed") {
    await client.captureException(ctx, {
      error: withoutMessage(outcome.error, tool),
      distinctId: connection.userId,
      additionalProperties: { $session_id: sessionId, tool, via: "agent" },
    });
  }
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "Error";
}

// The message of an unexpected error can quote the arguments of the call, a name or an observation among them:
// PostHog gets the kind of error and where it was thrown, the message stays in the logs of Convex.
function withoutMessage(error: unknown, tool: string): Error {
  const safe = new Error(`The tool ${tool} failed`);
  safe.name = errorName(error);
  const frames =
    error instanceof Error && error.stack !== undefined
      ? error.stack.split("\n").filter((line) => /^\s+at /.test(line))
      : [];
  safe.stack = [`${safe.name}: ${safe.message}`, ...frames].join("\n");
  return safe;
}
