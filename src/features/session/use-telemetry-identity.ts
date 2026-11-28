import { useEffect } from "react";

import type { Me } from "@/features/session/me";
import { identifyAccount } from "@/telemetry";

/**
 * Tells the telemetry who is signed in, `null` for nobody, `undefined` while the session is still being checked:
 * until then `users.me` answers `null` for someone who is signed in, and must not sign them out of their session
 * recording.
 */
export function useTelemetryIdentity(me: Me | null | undefined): void {
  const known = me !== undefined;
  const id = me?.id;
  const role = me?.role;
  useEffect(() => {
    if (!known) return;
    identifyAccount(id === undefined || role === undefined ? null : { id, role });
  }, [known, id, role]);
}
