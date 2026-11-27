import { ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { vi } from "vitest";

/**
 * Replaces the mutations of the Convex client: each call is recorded by function name; `answer` runs before it
 * resolves, as the live queries update before a mutation answers, and may throw a refusal. What it returns is the
 * answer of the mutation (`null` when it returns nothing).
 */
export function mockMutations(answer: (name: string) => unknown = () => undefined) {
  const calls: Array<[string, unknown]> = [];
  vi.spyOn(ConvexReactClient.prototype, "mutation").mockImplementation((...call) => {
    const name = getFunctionName(call[0]);
    calls.push([name, call[1]]);
    let result: unknown;
    try {
      result = answer(name);
    } catch (error) {
      return Promise.reject(error);
    }
    return Promise.resolve(result ?? null);
  });
  return calls;
}
