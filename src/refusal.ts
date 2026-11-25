import { ConvexError } from "convex/values";

/**
 * The `code` a function of the backend refused with, `null` for anything else it threw (network, a bug). Every
 * refusal is a `ConvexError` whose data is an object with a `code`.
 */
export function refusalCode(error: unknown): string | null {
  const data = refusalData(error);
  return data !== null && typeof data["code"] === "string" ? data["code"] : null;
}

/** The data of a refusal, for the codes that carry a detail next to their `code`. */
export function refusalData(error: unknown): Record<string, unknown> | null {
  if (!(error instanceof ConvexError)) return null;
  const data: unknown = error.data;
  if (typeof data !== "object" || data === null) return null;
  return { ...data };
}
