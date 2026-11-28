// Test helper of the PostHog component, re-exported with the types of `telemetry.helpers.d.ts`: the library
// ships it as a TypeScript source, kept out of `tsc` the way `auth.helpers.js` does.
export { register as registerPosthog } from "@posthog/convex/test";
