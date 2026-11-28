import { ConvexAuthProvider, useAuthActions } from "@convex-dev/auth/react";
import { api } from "@convex/_generated/api";
import { useQuery } from "@tanstack/react-query";
import { useConvexAuth, type ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";

import { meQuery } from "@/features/session/me";
import { SessionContext } from "@/features/session/session-context";
import { useTelemetryIdentity } from "@/features/session/use-telemetry-identity";

interface AuthSessionProps {
  convex: ConvexReactClient;
  children: ReactNode;
}

/** Session of the running app: Convex Auth keeps the tokens in the browser and renews them. */
export function AuthSession({ convex, children }: AuthSessionProps) {
  return (
    <ConvexAuthProvider
      client={convex}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
      <SessionBridge>{children}</SessionBridge>
    </ConvexAuthProvider>
  );
}

function SessionBridge({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const { signOut } = useAuthActions();
  // Signed in, but the live `users.me` has not answered with the account yet.
  const { data: me } = useQuery(meQuery);
  const loading = isLoading || (isAuthenticated && (me === undefined || me === null));
  useTelemetryIdentity(loading ? undefined : (me ?? null));
  return <SessionContext value={{ loading, signOut }}>{children}</SessionContext>;
}
