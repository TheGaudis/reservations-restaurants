import { isInAppPath } from "@/features/session/redirect";

/**
 * The flows that go through an emailed link. The link opens in a new tab of the browser that asked (the library
 * keeps a secret there), so the page to come back to is kept in `localStorage`, which tabs share.
 */
export type EmailedFlow = "signUp" | "passwordRecovery";

const KEYS: Record<EmailedFlow, string> = {
  signUp: "returnTarget.signUp",
  passwordRecovery: "returnTarget.passwordRecovery",
};

export type TargetStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// Reading `localStorage` throws where the browser blocks site data; the visitor then lands on the default page.
function browserStorage(): TargetStorage | null {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

/** Keeps `target` for when the emailed link of `flow` is opened; `undefined` forgets an older one. */
export function rememberReturnTarget(
  flow: EmailedFlow,
  target: string | undefined,
  storage = browserStorage(),
): void {
  try {
    if (target === undefined) storage?.removeItem(KEYS[flow]);
    else storage?.setItem(KEYS[flow], target);
  } catch {
    // Storage full or blocked: the link still works, and lands on the default page.
  }
}

/** The page kept for `flow`, if it is an in-app path: anything can write to `localStorage`. */
export function readReturnTarget(
  flow: EmailedFlow,
  storage = browserStorage(),
): string | undefined {
  try {
    const target = storage?.getItem(KEYS[flow]);
    return typeof target === "string" && isInAppPath(target) ? target : undefined;
  } catch {
    return undefined;
  }
}

export function forgetReturnTarget(flow: EmailedFlow, storage = browserStorage()): void {
  rememberReturnTarget(flow, undefined, storage);
}
