/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Address of the Convex deployment. */
  readonly VITE_CONVEX_URL?: string;
  /** Project key of PostHog (public). Unset: no telemetry. */
  readonly VITE_POSTHOG_KEY?: string;
  /** Where PostHog events go; the EU cloud when unset. */
  readonly VITE_POSTHOG_HOST?: string;
}
