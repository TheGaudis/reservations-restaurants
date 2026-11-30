import { beforeEach, describe, expect, it, vi } from "vitest";

const posthog = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  identify: vi.fn(),
  reset: vi.fn(),
  get_property: vi.fn(),
  onFeatureFlags: vi.fn(),
  isFeatureEnabled: vi.fn(),
  has_opted_out_capturing: vi.fn(() => false),
  get_session_id: vi.fn(() => "0199b3a0-7c1e-7d3a-9a55-2f4c8e6b1d07"),
  capture: vi.fn(),
  opt_out_capturing: vi.fn(),
  opt_in_capturing: vi.fn(),
  conversations: { open: vi.fn() },
}));

vi.mock("posthog-js", () => ({ posthog }));

let copies = 0;

/**
 * A fresh copy of the module, which keeps whether it started. The browser caches a module by its address, and
 * `vi.resetModules` does not reach it: each copy is asked under an address of its own.
 */
async function telemetry(key?: string) {
  copies += 1;
  const module: typeof import("@/telemetry") = await import(
    /* @vite-ignore */ `/src/telemetry.ts?copy=${copies}`
  );
  module.startTelemetry(key);
  return module;
}

beforeEach(() => {
  vi.clearAllMocks();
  posthog.has_opted_out_capturing.mockReturnValue(false);
});

describe("telemetry without a project key", () => {
  it("loads nothing and sends nothing", async () => {
    const { reportError, identifyAccount, flagEnabled, telemetryStarted } = await telemetry();
    reportError(new Error("boom"));
    identifyAccount({ id: "u1", role: "user" });
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    expect(telemetryStarted()).toBe(false);
    expect(flagEnabled("anything")).toBe(false);
    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.captureException).not.toHaveBeenCalled();
    expect(posthog.identify).not.toHaveBeenCalled();
  });
});

describe("telemetry with a project key", () => {
  it("masks every text and input of a recording, and the text of a clicked element", async () => {
    await telemetry("phc_test");
    await vi.waitFor(() => expect(posthog.init).toHaveBeenCalledTimes(1));
    expect(posthog.init).toHaveBeenCalledWith(
      "phc_test",
      expect.objectContaining({
        api_host: "https://eu.i.posthog.com",
        mask_all_text: true,
        session_recording: expect.objectContaining({ maskAllInputs: true, maskTextSelector: "*" }),
      }),
    );
  });

  it("keeps what happened before the library arrived: the account, then the errors", async () => {
    const { reportError, identifyAccount } = await telemetry("phc_test");
    const early = new Error("before the library");
    identifyAccount({ id: "u1", role: "staff" });
    reportError(early);
    expect(posthog.captureException).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(posthog.captureException).toHaveBeenCalledTimes(1));
    expect(posthog.identify).toHaveBeenCalledWith("u1", { role: "staff" });
    expect(posthog.captureException).toHaveBeenCalledWith(early);
  });

  it("reports the same error once, from the query cache then from the error boundary", async () => {
    const { reportError } = await telemetry("phc_test");
    await vi.waitFor(() => expect(posthog.init).toHaveBeenCalled());
    const error = new Error("server fault");
    reportError(error);
    reportError(error);
    await vi.waitFor(() => expect(posthog.captureException).toHaveBeenCalledTimes(1));
  });

  it("forgets the account on sign-out, and leaves a browser that never signed in alone", async () => {
    const { identifyAccount } = await telemetry("phc_test");
    await vi.waitFor(() => expect(posthog.onFeatureFlags).toHaveBeenCalled());
    posthog.get_property.mockReturnValue("anonymous");
    identifyAccount(null);
    expect(posthog.reset).not.toHaveBeenCalled();
    posthog.get_property.mockReturnValue("identified");
    identifyAccount(null);
    expect(posthog.reset).toHaveBeenCalledTimes(1);
  });

  it("tells the page when measurement is refused", async () => {
    const { refuseMeasurement, subscribeToConsent, measurementRefused } =
      await telemetry("phc_test");
    await vi.waitFor(() => expect(posthog.onFeatureFlags).toHaveBeenCalled());
    const listener = vi.fn();
    subscribeToConsent(listener);
    refuseMeasurement(true);
    posthog.has_opted_out_capturing.mockReturnValue(true);
    expect(posthog.opt_out_capturing).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(measurementRefused()).toBe(true);
  });
});

describe("what a booking tells the backend about the visit", () => {
  it("gives no session without a project key, and records nothing", async () => {
    const { telemetrySession, record } = await telemetry();
    record("agent_allowed", { client: "Claude" });
    expect(telemetrySession()).toBeNull();
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("gives the session of the visit once the library is there", async () => {
    const { telemetrySession, record } = await telemetry("phc_test");
    expect(telemetrySession()).toBeNull();
    await vi.waitFor(() => expect(posthog.init).toHaveBeenCalledTimes(1));
    expect(telemetrySession()).toBe("0199b3a0-7c1e-7d3a-9a55-2f4c8e6b1d07");
    record("agent_allowed", { client: "Claude" });
    expect(posthog.capture).toHaveBeenCalledWith("agent_allowed", { client: "Claude" });
  });

  it("gives no session on a browser that refused to be measured", async () => {
    const { telemetrySession } = await telemetry("phc_test");
    await vi.waitFor(() => expect(posthog.init).toHaveBeenCalledTimes(1));
    posthog.has_opted_out_capturing.mockReturnValue(true);
    expect(telemetrySession()).toBeNull();
  });
});

describe("an error of the backend", () => {
  it("is reported by its first line, without the arguments a development backend quotes after it", async () => {
    const { reportError } = await telemetry("phc_test");
    await vi.waitFor(() => expect(posthog.init).toHaveBeenCalledTimes(1));
    const headline = "[CONVEX M(staffBookings:add)] [Request ID: a898a242c4c69da7] Server Error";
    reportError(
      new Error(
        `${headline}\nArgumentValidationError: Object is missing the required field \`session\`.\n\nObject: {for: {name: "Camille Martin"}, observation: "Sans gluten"}`,
      ),
    );
    const [sent] = posthog.captureException.mock.calls[0] ?? [];
    expect(sent).toBeInstanceOf(Error);
    expect(sent).toMatchObject({ message: headline });
    expect(String(sent instanceof Error ? sent.stack : "")).not.toContain("Camille");
  });
});
