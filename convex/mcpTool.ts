import {
  callToolResult,
  createTool,
  type ToolAnnotations,
  type ToolDefinition,
} from "@convex-dev/mcp";
import { ConvexError, type GenericValidator, type PropertyValidators } from "convex/values";

import type { Id } from "./_generated/dataModel.js";
import type { AgentScope } from "./functions.ts";

const tool = createTool<Id<"users">>();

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

/**
 * A tool of the MCP server. A refusal of the app becomes a tool error that names its code, so the model can act on
 * it; any other failure stays the component's generic error, its details only in the logs. Every tool names its
 * scope and its annotations.
 */
export function agentTool<
  Args extends PropertyValidators = Record<string, never>,
  Returns extends GenericValidator | undefined = undefined,
>(
  definition: ToolDefinition<Args, Returns, Id<"users">> & {
    scope: AgentScope;
    annotations: ToolAnnotations;
  },
) {
  return tool<Args, Returns>({
    ...definition,
    handler: async (ctx, args, user) => {
      try {
        return await definition.handler(ctx, args, user);
      } catch (error) {
        if (!(error instanceof ConvexError)) throw error;
        return callToolResult({
          content: [{ type: "text", text: refusalText(error.data) }],
          isError: true,
        });
      }
    },
  });
}

/**
 * A group of tools. Declared, not inferred: the tools reach `internal`, whose type is built from every module of
 * `convex/`, theirs included.
 */
export type AgentTools = Record<string, ReturnType<typeof agentTool>>;
