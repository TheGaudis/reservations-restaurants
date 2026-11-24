import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { RawIntlProvider } from "react-intl";

import { intl } from "@/intl/intl";
import { routeTree } from "@/routeTree.gen";

export function getRouter() {
  const queryClient = new QueryClient();
  return createRouter({
    routeTree,
    basepath: import.meta.env.BASE_URL, // `base` of vite.config.ts
    context: { queryClient },
    scrollRestoration: true,
    Wrap: ({ children }) => (
      <QueryClientProvider client={queryClient}>
        <RawIntlProvider value={intl}>{children}</RawIntlProvider>
      </QueryClientProvider>
    ),
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
