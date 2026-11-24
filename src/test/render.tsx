import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";
import { render } from "vitest-browser-react";

import { createAppRouter } from "@/router";
import { TestProviders } from "@/test/providers";
import type { Accent } from "@/test/providers";
import { StaticSession } from "@/test/StaticSession";

// Styles of index.html: tokens, base rules, print rules.
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/print.css";

/**
 * A query cache with no backend behind it: a test fills it with `queryClient.setQueryData(liveQuery(…).queryKey,
 * data)` before rendering. A query the test did not fill fails, which names what is missing.
 */
export function testQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
}

interface RenderOptions {
  /** Restaurant accent of the container; none: blue. */
  accent?: Accent;
  /** Defaults to an empty cache: nothing leaks from a test to the next. */
  queryClient?: QueryClient;
}

/**
 * Renders a component with the providers of the app (Query, react-intl, app container). Asynchronous, like
 * `render` of vitest-browser-react 2: await it before querying the screen.
 */
export async function renderWithProviders(ui: ReactNode, options: RenderOptions = {}) {
  const queryClient = options.queryClient ?? testQueryClient();
  const screen = await render(
    <TestProviders queryClient={queryClient} accent={options.accent}>
      {ui}
    </TestProviders>,
  );
  return { screen, queryClient };
}

/**
 * Renders the whole app at `url` (path and search) with a memory history: routes, loaders and the router's `Wrap`.
 * The Convex client points nowhere and only connects if a test calls a mutation it did not replace.
 */
export async function renderRoute(url: string, queryClient: QueryClient = testQueryClient()) {
  const convex = new ConvexReactClient("https://backend.invalid");
  const router = createAppRouter({ convex, queryClient }, StaticSession);
  router.update({ ...router.options, history: createMemoryHistory({ initialEntries: [url] }) });
  const screen = await render(<RouterProvider router={router} />);
  return { router, screen, queryClient };
}
