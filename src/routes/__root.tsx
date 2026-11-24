import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { useRef } from "react";
import { FormattedMessage } from "react-intl";

import { Toaster } from "@/ui/feedback/Toaster";

interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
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

function NotFound() {
  return (
    <main>
      <h1>
        <FormattedMessage
          id="notFound.title"
          defaultMessage="Page introuvable"
          description="titre de la page affichée pour une adresse inconnue"
        />
      </h1>
      <p>
        <Link to="/">
          <FormattedMessage
            id="notFound.home"
            defaultMessage="Revenir à l'accueil"
            description="lien de la page introuvable vers l'accueil"
          />
        </Link>
      </p>
    </main>
  );
}
