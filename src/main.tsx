import { isNotFound, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { connectClients } from "@/clients";
import { AuthSession } from "@/features/session/AuthSession";
import { activeLocale, LANGUAGE_TAGS } from "@/intl/locale";
import { createAppRouter } from "@/router";
import { reportError, startTelemetry } from "@/telemetry";

const container = document.getElementById("root");
if (container === null) throw new Error("index.html has no #root");
document.documentElement.lang = LANGUAGE_TAGS[activeLocale];

// Written to .env.local by `pnpm dev:backend`; a repository variable in CI.
const convexUrl = import.meta.env.VITE_CONVEX_URL;
if (convexUrl === undefined) throw new Error("VITE_CONVEX_URL is not set: run `pnpm dev:backend`");

// A repository variable in CI, `.env.development.local` for `pnpm dev`. Unset: nothing is measured or sent.
startTelemetry(import.meta.env.VITE_POSTHOG_KEY, import.meta.env.VITE_POSTHOG_HOST);

createRoot(container, {
  // What an error boundary caught, the error page of a route included. React logs it by default: so does this.
  onCaughtError: (error) => {
    if (!isNotFound(error)) reportError(error);
    console.error(error);
  },
}).render(
  <StrictMode>
    <RouterProvider router={createAppRouter(connectClients(convexUrl), AuthSession)} />
  </StrictMode>,
);
