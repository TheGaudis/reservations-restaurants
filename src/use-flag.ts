import { useSyncExternalStore } from "react";

import { flagEnabled, subscribeToFlags } from "@/telemetry";

/**
 * Whether a feature flag of PostHog is on for this visitor; off until the flags arrive and when telemetry is
 * off. A flag only hides or shows: a rule it guards is checked again by the backend.
 */
export function useFlag(flag: string): boolean {
  return useSyncExternalStore(subscribeToFlags, () => flagEnabled(flag));
}
