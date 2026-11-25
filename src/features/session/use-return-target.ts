import { useEffect, useState } from "react";

import {
  forgetReturnTarget,
  readReturnTarget,
  type EmailedFlow,
} from "@/features/session/return-target";

/**
 * The page kept for `flow` when the email was asked for, read once when the link's page opens, and forgotten from
 * the browser once `done`.
 */
export function useReturnTarget(flow: EmailedFlow, done: boolean): string | undefined {
  const [target] = useState(() => readReturnTarget(flow));
  useEffect(() => {
    if (done) forgetReturnTarget(flow);
  }, [flow, done]);
  return target;
}
