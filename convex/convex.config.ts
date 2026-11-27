import authEmail from "@convex-dev/auth/components/email/convex.config.js";
import authPassword from "@convex-dev/auth/components/password/convex.config.js";
import auth from "@convex-dev/auth/convex.config.js";
import mcp from "@convex-dev/mcp/convex.config.js";
import resend from "@convex-dev/resend/convex.config.js";
import posthog from "@posthog/convex/convex.config.js";
import { defineApp } from "convex/server";
import { v } from "convex/values";

// Variables of the deployment (`convex env set`), read as `env` from `_generated/server`.
const app = defineApp({
  env: {
    // Address of the site, without a trailing slash: the emailed links land there. Unset: no email leaves, so
    // nobody signs up or resets a password. Optional only so that a new backend can start before it is set.
    SITE_URL: v.optional(v.string()),
    // Comma-separated domains whose addresses may hold an account. Unset: nobody signs in.
    ALLOWED_EMAIL_DOMAINS: v.optional(v.string()),
    // Unset on a development backend: emails are kept in `devOutbox` instead of sent.
    RESEND_API_KEY: v.optional(v.string()),
    SENDER_EMAIL: v.optional(v.string()),
    SENDER_NAME: v.optional(v.string()),
    // PostHog project key (`phc_…`). Unset: no event leaves the backend and no flag is read.
    POSTHOG_PROJECT_TOKEN: v.optional(v.string()),
    // Unset, the component sends to the US cloud: the project is on `https://eu.i.posthog.com`.
    POSTHOG_HOST: v.optional(v.string()),
    // Secret key that lets queries read feature flags; without it only events are sent.
    POSTHOG_PERSONAL_API_KEY: v.optional(v.string()),
  },
});

// Convex Auth: sessions (`auth`), passwords, verified addresses and their emailed links. The names are the ones
// `convex/auth.ts` reads on `components`.
app.use(auth);
app.use(authPassword);
app.use(authEmail);
app.use(resend);
app.use(posthog, {
  env: {
    POSTHOG_PROJECT_TOKEN: app.env.POSTHOG_PROJECT_TOKEN,
    POSTHOG_HOST: app.env.POSTHOG_HOST,
    POSTHOG_PERSONAL_API_KEY: app.env.POSTHOG_PERSONAL_API_KEY,
  },
});
app.use(mcp);

export default app;
