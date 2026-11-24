import { QueryClientProvider } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { ConvexProvider } from "convex/react";
import { RawIntlProvider } from "react-intl";

import type { Clients } from "@/clients";
import { NotFound } from "@/features/shell/NotFound";
import { PageError } from "@/features/shell/PageError";
import { PagePending } from "@/features/shell/PagePending";
import { intl } from "@/intl/intl";
import { routeTree } from "@/routeTree.gen";

export function createAppRouter({ convex, queryClient }: Clients) {
  return createRouter({
    routeTree,
    basepath: import.meta.env.BASE_URL, // `base` of vite.config.ts
    context: { queryClient },
    defaultPreloadStaleTime: 0, // the query cache owns freshness
    scrollRestoration: true,
    defaultPendingComponent: PagePending,
    defaultErrorComponent: PageError,
    defaultNotFoundComponent: NotFound,
    Wrap: ({ children }) => (
      <ConvexProvider client={convex}>
        <QueryClientProvider client={queryClient}>
          <RawIntlProvider value={intl}>{children}</RawIntlProvider>
        </QueryClientProvider>
      </ConvexProvider>
    ),
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
