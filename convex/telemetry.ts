import { PostHog } from "@posthog/convex";
import type { Scheduler } from "convex/server";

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
 * Records that the account `userId` did `event`, under the id the site identifies it with. Sent after the
 * mutation commits, and not at all when it fails.
 */
export async function track(
  ctx: { scheduler: Scheduler },
  userId: Id<"users">,
  event: string,
  properties: Properties,
): Promise<void> {
  await posthog().capture(ctx, { distinctId: userId, event, properties });
}
