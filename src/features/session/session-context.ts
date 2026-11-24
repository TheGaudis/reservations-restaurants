import { createContext, use } from "react";

/** What the screens need to know of the sign-in state, beyond the account that `meQuery` answers. */
export interface Session {
  /**
   * True until the browser's stored session has been checked and the backend knows who is calling. Until then
   * `meQuery` may still answer `null` for someone who is signed in.
   */
  loading: boolean;
  signOut: () => Promise<void>;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = use(SessionContext);
  if (session === null) throw new Error("No session provider above this component");
  return session;
}
