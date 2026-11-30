import type { PostHog } from "posthog-js";

// PostHog (EU cloud): usage events, error reports, masked session recordings, feature flags and the support
// widget. Nothing below reaches the network until `startTelemetry` got a project key, which tests and local
// builds never give it. The library is a chunk of its own, fetched after the first render: what happens before
// it arrives is kept and replayed.

interface Account {
  id: string;
  role: string;
}

let started = false;
let client: PostHog | null = null;

const early: { errors: unknown[]; account?: Account | null; support: boolean } = {
  errors: [],
  support: false,
};

const flagListeners = new Set<() => void>();
const consentListeners = new Set<() => void>();

function notify(listeners: Set<() => void>): void {
  for (const listener of listeners) listener();
}

function keepEarlyError(event: ErrorEvent | PromiseRejectionEvent): void {
  early.errors.push(event instanceof ErrorEvent ? event.error : event.reason);
}

/** Whether a project key was given: the pieces of the interface about telemetry show only then. */
export function telemetryStarted(): boolean {
  return started;
}

/** Called once, before the first render, so that an error of the first page is reported too. */
export function startTelemetry(key: string | undefined, host = "https://eu.i.posthog.com"): void {
  if (key === undefined || key === "" || started) return;
  started = true;
  window.addEventListener("error", keepEarlyError);
  window.addEventListener("unhandledrejection", keepEarlyError);
  void load(key, host);
}

async function load(key: string, host: string): Promise<void> {
  const { posthog } = await import("posthog-js");
  posthog.init(key, {
    api_host: host,
    defaults: "2026-08-30",
    capture_exceptions: true,
    capture_performance: { web_vitals: true },
    capture_heatmaps: true,
    // A clicked row can hold a name: the text of the element stays in the browser.
    mask_all_text: true,
    session_recording: {
      // Every text and every input is replaced by asterisks in the browser, so that a recording shows the layout
      // and the gestures and never a name, a class or an observation.
      maskAllInputs: true,
      maskTextSelector: "*",
      recordBody: false,
      recordHeaders: false,
    },
  });
  client = posthog;
  window.removeEventListener("error", keepEarlyError);
  window.removeEventListener("unhandledrejection", keepEarlyError);
  posthog.onFeatureFlags(() => notify(flagListeners));
  if (early.account !== undefined) identifyAccount(early.account);
  for (const error of early.errors) reportError(error);
  early.errors = [];
  if (early.support) openSupport();
  notify(consentListeners);
}

const reported = new WeakSet<object>();

/**
 * Reports an error nobody expected. A failed query reaches this twice, from the query cache and from the error
 * boundary of its route: the second call is dropped.
 */
export function reportError(error: unknown): void {
  if (!started) return;
  if (client === null) {
    early.errors.push(error);
    return;
  }
  if (typeof error === "object" && error !== null) {
    if (reported.has(error)) return;
    reported.add(error);
  }
  client.captureException(withoutArguments(error));
}

// An error of the backend reads « [CONVEX M(module:function)] [Request ID: …] Server Error », and on a development
// backend goes on with the details, which quote the arguments of the call: a name or an observation among them.
// Only that first line leaves the browser; the request id finds the rest in the logs of Convex.
function withoutArguments(error: unknown): unknown {
  if (!(error instanceof Error) || !error.message.startsWith("[CONVEX ")) return error;
  const [headline = ""] = error.message.split("\n");
  if (headline === error.message) return error;
  const kept = new Error(headline);
  kept.name = error.name;
  const told = `${error.name}: ${error.message}`;
  if (error.stack !== undefined) {
    kept.stack = error.stack.startsWith(told)
      ? `${error.name}: ${headline}${error.stack.slice(told.length)}`
      : error.stack;
  }
  return kept;
}

/**
 * Ties what follows to an account, by its id and role alone, or to nobody once signed out. `null` on a browser
 * that was never signed in changes nothing.
 */
export function identifyAccount(account: Account | null): void {
  if (client === null) {
    early.account = account;
  } else if (account !== null) {
    client.identify(account.id, { role: account.role });
  } else if (client.get_property("$user_state") === "identified") {
    client.reset();
  }
}

/**
 * The id of the visit, sent with a booking or an order so that the backend ties its event to it. `null` while
 * nothing is measured here (no key, measurement refused, library not loaded): the backend then records nothing.
 */
export function telemetrySession(): string | null {
  if (client === null || client.has_opted_out_capturing()) return null;
  return client.get_session_id();
}

/** Records something a person did on a screen; dropped while nothing is measured. */
export function record(event: string, properties: Record<string, string | number | boolean>): void {
  client?.capture(event, properties);
}

/** Opens the support widget, where a ticket carries the page and the recording of the session. */
export function openSupport(): void {
  if (client === null) early.support = true;
  else client.conversations.open();
}

/** Calls `listener` when the flags arrive or change; returns how to stop. */
export function subscribeToFlags(listener: () => void): () => void {
  flagListeners.add(listener);
  return () => flagListeners.delete(listener);
}

/** A flag that did not load, or with telemetry off, reads as off. */
export function flagEnabled(flag: string): boolean {
  return client?.isFeatureEnabled(flag) === true;
}

export function subscribeToConsent(listener: () => void): () => void {
  consentListeners.add(listener);
  return () => consentListeners.delete(listener);
}

/** Whether this browser refused to be measured; PostHog keeps the answer in the browser's storage. */
export function measurementRefused(): boolean {
  return client?.has_opted_out_capturing() === true;
}

export function refuseMeasurement(refused: boolean): void {
  if (client === null) return;
  if (refused) client.opt_out_capturing();
  else client.opt_in_capturing();
  notify(consentListeners);
}
