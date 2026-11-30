import { register as registerMcp } from "@convex-dev/mcp/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { backend, openMenuDay, signedIn, type Backend } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");
const SESSION = "0199b3a0-7c1e-7d3a-9a55-2f4c8e6b1d07";
const TWO_STUDENTS = { students: 2, staff: 0, externals: 0 };

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

interface Sent {
  distinctId: string;
  event: string;
  properties: Record<string, unknown>;
}

/** What the backend scheduled on the PostHog component, per function of the component. */
async function scheduled(t: Backend, name: string): Promise<Record<string, unknown>[]> {
  const jobs = await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect());
  return jobs.filter((job) => job.name === name).flatMap((job) => job.args);
}

async function captures(t: Backend): Promise<Sent[]> {
  return (await scheduled(t, "lib:capture")).map((args) => ({
    distinctId: String(args["distinctId"]),
    event: String(args["event"]),
    properties: JSON.parse(String(args["properties"])),
  }));
}

async function withDay(t: Backend) {
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const serviceId = await openMenuDay(staff.as, {
    restaurant: "pedagogique",
    date: "2026-10-06",
    menu: "Velouté, volaille, tarte",
    theme: "",
    note: "",
    capacity: 10,
  });
  return { staff, serviceId };
}

async function bookTwoSeats(t: Backend, session: string | null) {
  const { serviceId } = await withDay(t);
  const camille = await signedIn(t, "user", "Camille Martin");
  await camille.as.mutation(api.bookings.book, {
    serviceId,
    guests: TWO_STUDENTS,
    observation: "Sans gluten pour Camille",
    session,
  });
  return camille;
}

describe("telemetry of the backend", () => {
  it("sends nothing while the deployment has no project token", async () => {
    const t = backend();
    await bookTwoSeats(t, SESSION);
    expect(await captures(t)).toStrictEqual([]);
  });

  it("records a booking under the id of the account and the session of the browser, without anything that names a person", async () => {
    vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_test");
    const t = backend();
    const camille = await bookTwoSeats(t, SESSION);
    expect(await captures(t)).toStrictEqual([
      {
        distinctId: camille.userId,
        event: "booking_made",
        properties: { date: "2026-10-06", seats: 2, via: "site", $session_id: SESSION },
      },
    ]);
    const sent = JSON.stringify(await scheduled(t, "lib:capture"));
    expect(sent).not.toContain("Camille");
    expect(sent).not.toContain("gluten");
    expect(sent).not.toContain("lycee.example");
  });

  it.each([
    { session: null, why: "a browser that measures nothing" },
    { session: "", why: "an empty id" },
    { session: 'x", "$set": {"name": "Camille"}', why: "something that is not an id" },
    { session: "a".repeat(101), why: "an id too long" },
  ])("records nothing for a booking sent with $why", async ({ session }) => {
    vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_test");
    const t = backend();
    await bookTwoSeats(t, session);
    expect(await captures(t)).toStrictEqual([]);
  });
});

const SITE = "https://backend.example.site";

function mcpBackend() {
  vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_test");
  vi.stubEnv("CONVEX_SITE_URL", SITE);
  const t = backend();
  registerMcp(t);
  return t;
}

async function callTool(t: Backend, userId: Id<"users">, name: string, args: object) {
  const { apiKey } = await t.action(internal.mcp.createApiKeyForUser, {
    userId,
    scopes: ["bookings:read", "bookings:write"],
  });
  const response = await t.fetch("/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-06-18",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });
  expect(response.status).toBe(200);
}

describe("telemetry of the calls of an agent", () => {
  it("records a call of a tool and the booking it made, in one session, without its arguments", async () => {
    const t = mcpBackend();
    const { serviceId } = await withDay(t);
    const camille = await signedIn(t, "user", "Camille Martin");
    await callTool(t, camille.userId, "book_menu", {
      serviceId,
      guests: TWO_STUDENTS,
      observation: "Sans gluten pour Camille",
    });
    const sent = await captures(t);
    const session = sent[0]?.properties["$session_id"];
    expect(session).toMatch(/^ses_[0-9a-f]{32}$/);
    expect(sent).toStrictEqual([
      {
        distinctId: camille.userId,
        event: "booking_made",
        properties: { date: "2026-10-06", seats: 2, via: "agent", $session_id: session },
      },
      {
        distinctId: camille.userId,
        event: "$mcp_tool_call",
        properties: {
          $mcp_source: "posthog_mcp_analytics",
          $session_id: session,
          $mcp_server_name: "reservations",
          $mcp_server_version: "1.0.0",
          $mcp_tool_name: "book_menu",
          $mcp_is_error: false,
          $mcp_duration_ms: 0,
          $mcp_client_name: "api-key",
        },
      },
    ]);
    const raw = JSON.stringify(await scheduled(t, "lib:capture"));
    expect(raw).not.toContain("Camille");
    expect(raw).not.toContain("gluten");
    expect(await scheduled(t, "lib:captureException")).toStrictEqual([]);
  });

  it("records a call the app refused with the code of the refusal", async () => {
    const t = mcpBackend();
    const { serviceId } = await withDay(t);
    const camille = await signedIn(t, "user", "Camille Martin");
    await callTool(t, camille.userId, "book_menu", {
      serviceId,
      guests: { students: 11, staff: 0, externals: 0 },
      observation: "",
    });
    const sent = await captures(t);
    expect(sent.map((one) => one.event)).toStrictEqual(["$mcp_tool_call"]);
    expect(sent[0]?.properties).toMatchObject({
      $mcp_tool_name: "book_menu",
      $mcp_is_error: true,
      $mcp_error_type: "full",
      $mcp_error_message: "Refused by the app: full",
    });
    expect(await scheduled(t, "lib:captureException")).toStrictEqual([]);
  });

  it("reports an unexpected failure as an error, without the message that quotes the arguments", async () => {
    const t = mcpBackend();
    await withDay(t);
    const camille = await signedIn(t, "user", "Camille Martin");
    // An id of another table passes the validator of the tool and fails in the function.
    await callTool(t, camille.userId, "book_menu", {
      serviceId: camille.userId,
      guests: TWO_STUDENTS,
      observation: "Sans gluten pour Camille",
    });
    const sent = await captures(t);
    expect(sent.map((one) => one.event)).toStrictEqual(["$mcp_tool_call"]);
    expect(sent[0]?.properties).toMatchObject({
      $mcp_is_error: true,
      $mcp_error_type: "internal",
    });
    const errors = await scheduled(t, "lib:captureException");
    expect(errors).toHaveLength(1);
    const raw = JSON.stringify(errors);
    expect(raw).toContain("book_menu");
    expect(raw).not.toContain("gluten");
  });
});
