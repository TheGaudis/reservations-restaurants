import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { useRef } from "react";

import { meQuery } from "@/features/session/me";
import { NotFound } from "@/features/shell/NotFound";
import { PageFrame } from "@/features/shell/PageFrame";
import { useFreshLoaders } from "@/features/shell/use-fresh-loaders";
import { usePageAnnouncement } from "@/features/shell/use-page-announcement";
import { Toaster } from "@/ui/feedback/Toaster";
import { fontsLoaded } from "@/ui/fonts";

interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  // A page opened on an anchor scrolls to it as it shows: it waits for its fonts, which would otherwise rewrap the
  // text above the anchor after the scroll. Any other page shows at once and takes its fonts when they come.
  loader: async ({ context, location }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(meQuery),
      location.hash === "" ? undefined : fontsLoaded(),
    ]);
  },
  component: AppRoot,
  notFoundComponent: NotFound,
});

// The frame is mounted once: a navigation only changes what `<Outlet />` renders.
// `.app-root` is the stacking context of the app: Base UI portals, appended to <body>, stay above it. Toasts render
// in an element of their own after it, inside the container of a route test.
function AppRoot() {
  const toasts = useRef<HTMLDivElement>(null);
  useFreshLoaders();
  usePageAnnouncement();
  return (
    <>
      <div className="app-root">
        <PageFrame>
          <Outlet />
        </PageFrame>
      </div>
      <div ref={toasts} />
      <Toaster container={toasts} />
      {/* Both render nothing in a production build. */}
      <TanStackRouterDevtools />
      <ReactQueryDevtools />
    </>
  );
}
