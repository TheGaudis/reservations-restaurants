import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { useRef } from "react";

import { meQuery } from "@/features/session/me";
import { NotFound } from "@/features/shell/NotFound";
import { SiteHeader } from "@/features/shell/SiteHeader";
import { Toaster } from "@/ui/feedback/Toaster";

interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery),
  component: AppRoot,
  notFoundComponent: NotFound,
});

// `.app-root` is the stacking context of the app: Base UI portals, appended to <body>, stay above it. Toasts render
// in an element of their own after it, inside the container of a route test.
function AppRoot() {
  const toasts = useRef<HTMLDivElement>(null);
  return (
    <>
      <div className="app-root">
        <SiteHeader />
        <Outlet />
      </div>
      <div ref={toasts} />
      <Toaster container={toasts} />
      {/* Both render nothing in a production build. */}
      <TanStackRouterDevtools />
      <ReactQueryDevtools />
    </>
  );
}
