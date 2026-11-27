import { QueryClientProvider } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import type { ConvexReactClient } from "convex/react";
import type { ComponentType, ReactNode } from "react";
import { RawIntlProvider } from "react-intl";

import type { Clients } from "@/clients";
import { rememberAgenda } from "@/features/services/use-agenda-return";
import { NotFound } from "@/features/shell/NotFound";
import { PageError } from "@/features/shell/PageError";
import { PagePending } from "@/features/shell/PagePending";
import { intl } from "@/intl/intl";
import { routeTree } from "@/routeTree.gen";

/** Provides the Convex client and the sign-in state: `AuthSession` in the app, a static one in tests. */
export type SessionProvider = ComponentType<{ convex: ConvexReactClient; children: ReactNode }>;

export function createAppRouter({ convex, queryClient }: Clients, Session: SessionProvider) {
  const router = createRouter({
    routeTree,
    basepath: import.meta.env.BASE_URL, // `base` of vite.config.ts
    context: { queryClient },
    // Hovering, focusing or touching a link runs the loaders of its page, so a loader must accept any visitor; the
    // navigation runs them again, with a fresh « now ».
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0, // the query cache owns freshness
    scrollRestoration: true,
    // A new page starts at its top at once: with the `smooth` of base.css, it slid up under the finger.
    scrollRestorationBehavior: "instant",
    defaultPendingComponent: PagePending,
    defaultErrorComponent: PageError,
    defaultNotFoundComponent: NotFound,
    Wrap: ({ children }) => (
      <QueryClientProvider client={queryClient}>
        <Session convex={convex}>
          <RawIntlProvider value={intl}>{children}</RawIntlProvider>
        </Session>
      </QueryClientProvider>
    ),
  });
  // A new router has not shown the agenda yet: the way back from a service page leads to the plain one.
  rememberAgenda(null);
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
  interface StaticDataRouteOption {
    /** The page shows seats or portions left, which follow the bookings live: the foot of the page says so. */
    liveCounts?: true;
  }
}
