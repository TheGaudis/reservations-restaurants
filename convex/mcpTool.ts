import {
  callToolResult,
  createTool,
  type ToolAnnotations,
  type ToolDefinition,
} from "@convex-dev/mcp";
import { ConvexError, type GenericValidator, type PropertyValidators } from "convex/values";

import type { Id } from "./_generated/dataModel.js";
import type { AgentScope } from "./functions.ts";
import { toolCalled } from "./telemetry.ts";

const tool = createTool<Id<"users">>();

/** A tool of the MCP server. Every tool names its scope and its annotations. */
export function agentTool<
  Args extends PropertyValidators = Record<string, never>,
  Returns extends GenericValidator | undefined = undefined,
>(
  definition: ToolDefinition<Args, Returns, Id<"users">> & {
    scope: AgentScope;
    annotations: ToolAnnotations;
  },
) {
  return tool<Args, Returns>(definition);
}

/**
 * A group of tools. Declared, not inferred: the tools reach `internal`, whose type is built from every module of
 * `convex/`, theirs included.
 */
export type AgentTools = Record<string, ReturnType<typeof agentTool>>;

/**
 * The text a model reads when the app refuses a call. The functions refuse with a `ConvexError` whose data names a
 * `code` (`alreadyBooked`, `full` with `remaining`…), the one the screens turn into a sentence: the model gets it
 * with all its data.
 */
function refusalText(data: unknown): string {
  const json = JSON.stringify(data);
  if (typeof data === "object" && data !== null && "code" in data) {
    return `Refused by the app with code "${String(data.code)}": ${json}`;
  }
  return typeof data === "string" ? `Refused by the app: ${data}` : `Refused by the app: ${json}`;
}

function refusalCode(data: unknown): string {
  return typeof data === "object" &&
    data !== null &&
    "code" in data &&
    typeof data.code === "string"
    ? data.code
    : "refused";
}

/**
 * The tools as the server runs them, each under its name. A refusal of the app becomes a tool error that names
 * its code, so the model can act on it; any other failure stays the component's generic error, its details only
 * in the logs. Every call is recorded with how it ended (`toolCalled`).
 */
export function served(tools: AgentTools): AgentTools {
  return Object.fromEntries(
    Object.entries(tools).map(([name, definition]) => [
      name,
      {
        ...definition,
        handler: async (ctx, args, user) => {
          const startedAt = Date.now();
          try {
            const result: unknown = await definition.handler(ctx, args, user);
            await toolCalled(ctx, user, { tool: name, startedAt, outcome: { kind: "done" } });
            return result;
          } catch (error) {
            if (!(error instanceof ConvexError)) {
              await toolCalled(ctx, user, {
                tool: name,
                startedAt,
                outcome: { kind: "failed", error },
              });
              throw error;
            }
            const data: unknown = error.data;
            await toolCalled(ctx, user, {
              tool: name,
              startedAt,
              outcome: { kind: "refused", code: refusalCode(data) },
            });
            return callToolResult({
              content: [{ type: "text", text: refusalText(data) }],
              isError: true,
            });
          }
        },
      },
    ]),
  );
}
