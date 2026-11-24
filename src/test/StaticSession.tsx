import { ConvexProvider, type ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";

import { SessionContext } from "@/features/session/session-context";

interface StaticSessionProps {
  convex: ConvexReactClient;
  children: ReactNode;
}

/** Session of a test: nothing loads and nothing is stored. Who is signed in comes from the query cache. */
export function StaticSession({ convex, children }: StaticSessionProps) {
  return (
    <ConvexProvider client={convex}>
      <SessionContext value={{ loading: false, signOut: () => Promise.resolve() }}>
        {children}
      </SessionContext>
    </ConvexProvider>
  );
}
