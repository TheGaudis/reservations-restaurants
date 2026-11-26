import { ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { vi } from "vitest";

/**
 * Replaces the mutations of the Convex client: each call is recorded by function name; `answer` runs before it
 * resolves, as the live queries update before a mutation answers, and may throw a refusal.
 */
export function mockMutations(answer: (name: string) => void = () => undefined) {
  const calls: Array<[string, unknown]> = [];
  vi.spyOn(ConvexReactClient.prototype, "mutation").mockImplementation((...call) => {
    const name = getFunctionName(call[0]);
    calls.push([name, call[1]]);
    try {
      answer(name);
    } catch (error) {
      return Promise.reject(error);
    }
    return Promise.resolve(null);
  });
  return calls;
}
