import { register as registerMcp } from "@convex-dev/mcp/test";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import type { AgentScope } from "./functions.ts";
import * as mcpModule from "./mcp.ts";
import {
  backend,
  itemsView,
  menuDetail,
  openItemsDay,
  openMenuDay,
  signedIn,
  type Backend,
} from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris: the days below are tomorrow and the day after.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");
const SITE = "https://backend.example.site";

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const ALL_SCOPES: AgentScope[] = [
  "bookings:read",
  "bookings:write",
  "staff:read",
  "staff:write",
  "admin:read",
  "admin:write",
];

const TOOLS = {
  "bookings:read": ["list_restaurants", "list_open_days", "get_day", "list_my_bookings"],
  "bookings:write": [
    "book_menu",
    "change_my_booking",
    "place_order",
    "change_my_order",
    "cancel_my_booking",
  ],
  "staff:read": ["staff_list_days", "staff_get_day", "staff_search_accounts"],
  "staff:write": [
    "staff_create_draft_days",
    "staff_update_menu_day",
    "staff_update_takeaway_day",
    "staff_add_item",
    "staff_update_item",
    "staff_remove_item",
    "staff_publish_day",
    "staff_unpublish_day",
    "staff_cancel_day",
    "staff_add_booking",
    "staff_update_booking",
    "staff_cancel_booking",
    "staff_add_order",
    "staff_update_order",
  ],
  "admin:read": ["admin_list_accounts"],
  "admin:write": ["admin_set_role", "admin_update_restaurant"],
} satisfies Record<AgentScope, string[]>;

const toolScopes = Object.entries(TOOLS).flatMap(([scope, names]) =>
  names.map((name) => ({ name, scope })),
);

function mcpBackend() {
  const t = backend();
  vi.stubEnv("CONVEX_SITE_URL", SITE);
  registerMcp(t);
  return t;
}

async function rpc(t: Backend, token: string | null, method: string, params: object = {}) {
  return await t.fetch("/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-06-18",
      ...(token === null ? {} : { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
}

async function keyFor(t: Backend, userId: Id<"users">, scopes: AgentScope[] = ALL_SCOPES) {
  const { apiKey } = await t.action(internal.mcp.createApiKeyForUser, { userId, scopes });
  return apiKey;
}

async function toolNames(t: Backend, key: string): Promise<string[]> {
  const list = await (await rpc(t, key, "tools/list")).json();
  return list.result.tools.map((listed: { name: string }) => listed.name);
}

/** The MCP result of a tool call; fails the test on an HTTP error. */
async function call(t: Backend, key: string, name: string, args: object = {}) {
  const response = await rpc(t, key, "tools/call", { name, arguments: args });
  expect(response.status).toBe(200);
  const body = await response.json();
  return body.result;
}

/** What a tool returned; fails the test on a tool error. */
async function structured(t: Backend, key: string, name: string, args: object = {}) {
  const result = await call(t, key, name, args);
  if (result.isError === true) throw new Error(result.content[0].text);
  return result.structuredContent;
}

/** The text of a tool error; fails the test when the call succeeded. */
async function refusal(t: Backend, key: string, name: string, args: object = {}): Promise<string> {
  const result = await call(t, key, name, args);
  expect(result.isError).toBe(true);
  return result.content[0].text;
}

const refusedWith = (code: string) => `Refused by the app with code "${code}"`;

const TWO_STUDENTS = { students: 2, staff: 0, externals: 0 };

/**
 * Both restaurants; a staff member, an admin and two diners; a menu day of 3 seats at the Restaurant Pédagogique
 * tomorrow and a takeaway day with one item at Aristide Briand the day after.
 */
async function fixture() {
  const t = mcpBackend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const admin = await signedIn(t, "admin", "Alex Lambert");
  const camille = await signedIn(t, "user", "Camille Martin");
  const zoe = await signedIn(t, "user", "Zoé Bernard");
  const menuDay = await openMenuDay(staff.as, {
    restaurant: "pedagogique",
    date: "2026-10-06",
    menu: "Velouté, volaille, tarte",
    theme: "",
    note: "",
    capacity: 3,
  });
  const itemsDay = await openItemsDay(t, staff.as, { restaurant: "aristide", date: "2026-10-07" });
  const itemId = await staff.as.mutation(api.items.add, {
    serviceId: itemsDay,
    name: "Wrap",
    price: 450,
    stock: 5,
    optionGroups: [],
  });
  return { t, staff, admin, camille, zoe, menuDay, itemsDay, itemId };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;

/** Arguments every tool accepts, on the days of `fixture`: a call with them reaches the function. */
async function sampleArgs(f: Fixture): Promise<Record<string, object>> {
  const bookingId = await f.camille.as.mutation(api.bookings.book, {
    session: null,
    serviceId: f.menuDay,
    guests: TWO_STUDENTS,
    observation: "",
  });
  const day = { serviceId: f.menuDay };
  const lines = [{ itemId: f.itemId, quantity: 1, selections: [] }];
  const prices = { student: 495, staff: 610, external: 990 };
  const item = { name: "Wrap", price: 450, stock: 5, optionGroups: [] };
  return {
    list_restaurants: {},
    list_open_days: { from: "2026-10-05" },
    get_day: { restaurant: "pedagogique", date: "2026-10-06" },
    list_my_bookings: {},
    book_menu: { ...day, guests: TWO_STUDENTS, observation: "" },
    change_my_booking: { ...day, guests: TWO_STUDENTS, observation: "" },
    place_order: { serviceId: f.itemsDay, lines, observation: "" },
    change_my_order: { serviceId: f.itemsDay, lines, observation: "" },
    cancel_my_booking: day,
    staff_list_days: { from: "2026-10-05" },
    staff_get_day: { restaurant: "pedagogique", date: "2026-10-06" },
    staff_search_accounts: { text: "camille" },
    staff_create_draft_days: { restaurant: "pedagogique", dates: ["2026-10-08"], mode: "menu" },
    staff_update_menu_day: {
      ...day,
      menu: "Soupe",
      theme: "",
      note: "",
      capacity: 3,
      closesAt: Date.parse("2026-10-06T08:00:00.000Z"),
      prices,
    },
    staff_update_takeaway_day: {
      serviceId: f.itemsDay,
      theme: "",
      note: "",
      closesAt: Date.parse("2026-10-07T08:00:00.000Z"),
    },
    staff_add_item: { serviceId: f.itemsDay, ...item },
    staff_update_item: { itemId: f.itemId, ...item },
    staff_remove_item: { itemId: f.itemId },
    staff_publish_day: day,
    staff_unpublish_day: day,
    staff_cancel_day: day,
    staff_add_booking: {
      ...day,
      for: { name: "Léa Petit", className: "" },
      guests: TWO_STUDENTS,
      observation: "",
    },
    staff_update_booking: { bookingId, guests: TWO_STUDENTS, observation: "" },
    staff_cancel_booking: { bookingId },
    staff_add_order: {
      serviceId: f.itemsDay,
      for: { name: "Léa Petit", className: "" },
      lines,
      observation: "",
    },
    staff_update_order: { bookingId, lines, observation: "" },
    admin_list_accounts: {},
    admin_set_role: { userId: f.zoe.userId, role: "staff" },
    admin_update_restaurant: {
      slug: "pedagogique",
      name: "Restaurant Pédagogique",
      description: "",
      defaultPrices: prices,
    },
  };
}

/** The data of the `ConvexError` `run` throws; fails the test when it succeeds or throws something else. */
async function errorData(run: Promise<unknown>): Promise<unknown> {
  try {
    await run;
  } catch (error) {
    if (error instanceof ConvexError) return error.data;
    throw error;
  }
  throw new Error("The call succeeded");
}

/** Everything the tools could change, to compare before and after a refused call. */
function snapshot(t: Backend) {
  return t.run(async (ctx) => ({
    users: await ctx.db.query("users").collect(),
    restaurants: await ctx.db.query("restaurants").collect(),
    services: await ctx.db.query("services").collect(),
    items: await ctx.db.query("items").collect(),
    bookings: await ctx.db.query("bookings").collect(),
  }));
}

describe("MCP server", () => {
  it("passes the component's own lint, but for its reading of admin:read", () => {
    // The component takes a scope whose name contains « admin » for a write scope, whatever follows. Any other
    // finding fails here.
    expect(mcpModule.mcp.lint()).toEqual([
      'Tool "admin_list_accounts" is read-only but requires the write-like scope "admin:read"; read-only connections can\'t use it.',
    ]);
  });

  it("exposes exactly the tools of each scope, under that scope", () => {
    const declared = Object.entries(mcpModule.mcp.options.tools).map(([name, tool]) => ({
      name,
      scope: tool.scope,
    }));
    expect(declared).toEqual(toolScopes);
  });

  it("annotates reads as read-only and cancellations, removals and role changes as destructive", () => {
    const tools = Object.entries(mcpModule.mcp.options.tools);
    expect(tools.map(([name, tool]) => [name, tool.annotations?.readOnlyHint])).toEqual(
      toolScopes.map(({ name, scope }) => [name, scope.endsWith(":read")]),
    );
    const destructive = tools.filter(([name]) => /cancel|remove|unpublish|set_role/u.test(name));
    expect(destructive.map(([name, tool]) => [name, tool.annotations?.destructiveHint])).toEqual(
      destructive.map(([name]) => [name, true]),
    );
  });

  it("takes no argument that names whose bookings a diner's tool touches", () => {
    const whose = new Set(["user", "userId", "account", "bookingId", "for"]);
    const named = [...TOOLS["bookings:read"], ...TOOLS["bookings:write"]].flatMap((name) =>
      Object.keys(mcpModule.mcp.options.tools[name]?.args ?? {})
        .filter((arg) => whose.has(arg))
        .map((arg) => `${name}.${arg}`),
    );
    expect(named).toEqual([]);
  });

  it("refuses a call without a credential and points at the discovery document", async () => {
    const t = mcpBackend();
    const response = await rpc(t, null, "tools/list");
    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toContain("resource_metadata=");
  });

  it("gives the address of the endpoint to anyone", async () => {
    const t = mcpBackend();
    expect(await t.query(api.mcp.endpoint, {})).toBe(`${SITE}/mcp`);
  });

  it("does not let an account make an API key for itself", () => {
    expect(Object.keys(mcpModule)).not.toContain("createApiKey");
    expect(Object.keys(mcpModule)).toContain("createApiKeyForUser");
  });
});

describe("MCP scopes and roles", () => {
  it("has sample arguments for every tool", async () => {
    const f = await fixture();
    expect(Object.keys(await sampleArgs(f)).toSorted()).toEqual(
      Object.keys(mcpModule.mcp.options.tools).toSorted(),
    );
  });

  it.each(toolScopes)(
    "$name: hidden from a connection without $scope, and refused with 403",
    async ({ name, scope }) => {
      const f = await fixture();
      const key = await keyFor(
        f.t,
        f.admin.userId,
        ALL_SCOPES.filter((granted) => granted !== scope),
      );
      expect(await toolNames(f.t, key)).not.toContain(name);
      const args = (await sampleArgs(f))[name];
      const before = await snapshot(f.t);
      const response = await rpc(f.t, key, "tools/call", { name, arguments: args });
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: "insufficient_scope" });
      expect(await snapshot(f.t)).toEqual(before);
    },
  );

  const staffAndAdminTools = toolScopes.filter(({ scope }) => !scope.startsWith("bookings:"));
  const adminTools = toolScopes.filter(({ scope }) => scope.startsWith("admin:"));

  it.each(staffAndAdminTools)(
    "$name: refused to a user account whose connection holds $scope",
    async ({ name }) => {
      const f = await fixture();
      const key = await keyFor(f.t, f.camille.userId);
      expect(await toolNames(f.t, key)).toContain(name);
      const args = (await sampleArgs(f))[name];
      const before = await snapshot(f.t);
      expect(await refusal(f.t, key, name, args)).toBe(
        `${refusedWith("forbidden")}: {"code":"forbidden"}`,
      );
      expect(await snapshot(f.t)).toEqual(before);
    },
  );

  it.each(adminTools)(
    "$name: refused to a staff account whose connection holds $scope",
    async ({ name }) => {
      const f = await fixture();
      const key = await keyFor(f.t, f.staff.userId);
      const args = (await sampleArgs(f))[name];
      const before = await snapshot(f.t);
      expect(await refusal(f.t, key, name, args)).toContain(refusedWith("forbidden"));
      expect(await snapshot(f.t)).toEqual(before);
    },
  );

  it("refuses a staff connection on the call after the account is demoted", async () => {
    const f = await fixture();
    const key = await keyFor(f.t, f.staff.userId, ["staff:read"]);
    const args = { from: "2026-10-05" };
    expect(await structured(f.t, key, "staff_list_days", args)).toMatchObject({
      days: [{ date: "2026-10-06" }, { date: "2026-10-07" }],
    });
    const adminKey = await keyFor(f.t, f.admin.userId, ["admin:write"]);
    await structured(f.t, adminKey, "admin_set_role", { userId: f.staff.userId, role: "user" });
    expect(await refusal(f.t, key, "staff_list_days", args)).toContain(refusedWith("forbidden"));
  });

  it("refuses a connection whose account no longer exists", async () => {
    const f = await fixture();
    const key = await keyFor(f.t, f.zoe.userId);
    await f.t.run((ctx) => ctx.db.delete("users", f.zoe.userId));
    expect(await refusal(f.t, key, "list_my_bookings")).toContain(refusedWith("unauthenticated"));
  });

  it("refuses an agent function called with a connection that lacks its scope", async () => {
    const f = await fixture();
    const user = { userId: f.staff.userId, scopes: ["staff:read"], connectionId: "test" };
    expect(
      await errorData(f.t.mutation(internal.services.agentPublish, { user, serviceId: f.menuDay })),
    ).toEqual({ code: "scopeNotGranted", scope: "staff:write" });
    const diner = { ...user, userId: f.camille.userId, scopes: ["staff:read", "bookings:write"] };
    expect(await errorData(f.t.query(internal.bookings.agentMine, { user: diner }))).toEqual({
      code: "scopeNotGranted",
      scope: "bookings:read",
    });
  });
});

describe("MCP diner tools", () => {
  it("reads what the screens read", async () => {
    const f = await fixture();
    const key = await keyFor(f.t, f.camille.userId, ["bookings:read"]);
    expect(await toolNames(f.t, key)).toEqual(TOOLS["bookings:read"]);
    expect(await structured(f.t, key, "list_restaurants")).toEqual({
      restaurants: await f.t.query(api.restaurants.list, {}),
    });
    const range = { from: "2026-10-05", to: "2026-10-31" };
    expect(await structured(f.t, key, "list_open_days", range)).toEqual({
      days: await f.t.query(api.services.list, range),
    });
    const day = { restaurant: "aristide", date: "2026-10-07" };
    expect(await structured(f.t, key, "get_day", day)).toEqual({
      day: await f.t.query(api.services.get, day),
    });
    expect(await structured(f.t, key, "get_day", { ...day, date: "2026-10-09" })).toEqual({
      day: null,
    });
  });

  it("books, changes, orders and cancels for the connected account", async () => {
    const f = await fixture();
    const key = await keyFor(f.t, f.camille.userId, ["bookings:read", "bookings:write"]);

    const { bookingId } = await structured(f.t, key, "book_menu", {
      serviceId: f.menuDay,
      guests: TWO_STUDENTS,
      observation: "Sans gluten",
    });
    expect(
      await call(f.t, key, "change_my_booking", {
        serviceId: f.menuDay,
        guests: { students: 1, staff: 1, externals: 0 },
        observation: "",
      }),
    ).toEqual({ content: [{ type: "text", text: "Booking changed." }] });
    await structured(f.t, key, "place_order", {
      serviceId: f.itemsDay,
      lines: [{ itemId: f.itemId, quantity: 2, selections: [] }],
      observation: "",
    });
    await call(f.t, key, "change_my_order", {
      serviceId: f.itemsDay,
      lines: [{ itemId: f.itemId, quantity: 3, selections: [] }],
      observation: "Sans sauce",
    });
    await call(f.t, key, "cancel_my_booking", { serviceId: f.itemsDay });

    const mine = await f.camille.as.query(api.bookings.mine, {});
    expect(await structured(f.t, key, "list_my_bookings")).toEqual({ bookings: mine });
    expect(mine).toMatchObject([
      {
        status: "cancelled",
        total: 3 * 450,
        observation: "Sans sauce",
        detail: { mode: "items", lines: [{ name: "Wrap", quantity: 3 }] },
      },
      {
        id: bookingId,
        status: "active",
        total: 495 + 610,
        detail: { mode: "menu", seats: 2 },
        service: { restaurant: "pedagogique", date: "2026-10-06" },
      },
    ]);
  });

  it("refuses a booking over the capacity with the app's code, and counts the seats right", async () => {
    const f = await fixture();
    const camille = await keyFor(f.t, f.camille.userId);
    const zoe = await keyFor(f.t, f.zoe.userId);
    const book = { serviceId: f.menuDay, guests: TWO_STUDENTS, observation: "" };
    await structured(f.t, camille, "book_menu", book);
    expect(await refusal(f.t, zoe, "book_menu", book)).toBe(
      `${refusedWith("full")}: {"code":"full","remaining":1}`,
    );
    const day = await f.t.query(api.services.get, {
      restaurant: "pedagogique",
      date: "2026-10-06",
    });
    expect(menuDetail(day).seatsBooked).toBe(2);
    expect(await refusal(f.t, camille, "book_menu", book)).toBe(
      `${refusedWith("alreadyBooked")}: {"code":"alreadyBooked"}`,
    );
  });

  it("keeps an unexpected failure generic", async () => {
    const f = await fixture();
    const key = await keyFor(f.t, f.camille.userId);
    // An id of another table passes the tool's schema, a string, and fails Convex's own validation.
    const result = await call(f.t, key, "cancel_my_booking", { serviceId: f.itemId });
    expect(result).toEqual({
      content: [{ type: "text", text: 'Tool "cancel_my_booking" failed. Please try again later.' }],
      isError: true,
    });
  });

  it("neither reads nor changes another diner's bookings", async () => {
    const f = await fixture();
    await f.camille.as.mutation(api.bookings.book, {
      session: null,
      serviceId: f.menuDay,
      guests: TWO_STUDENTS,
      observation: "Allergie aux noix",
    });
    await f.camille.as.mutation(api.orders.order, {
      session: null,
      serviceId: f.itemsDay,
      lines: [{ itemId: f.itemId, quantity: 1, selections: [] }],
      observation: "",
    });
    const camilleBefore = await f.camille.as.query(api.bookings.mine, {});
    const zoe = await keyFor(f.t, f.zoe.userId);

    expect(await structured(f.t, zoe, "list_my_bookings")).toEqual({ bookings: [] });
    const lines = [{ itemId: f.itemId, quantity: 4, selections: [] }];
    const attempts = [
      ["change_my_booking", { serviceId: f.menuDay, guests: TWO_STUDENTS, observation: "" }],
      ["change_my_order", { serviceId: f.itemsDay, lines, observation: "" }],
      ["cancel_my_booking", { serviceId: f.menuDay }],
      ["cancel_my_booking", { serviceId: f.itemsDay }],
    ] as const;
    const refusals = [];
    for (const [name, args] of attempts) refusals.push(await refusal(f.t, zoe, name, args));
    expect(refusals).toEqual(
      attempts.map(() => `${refusedWith("bookingNotFound")}: {"code":"bookingNotFound"}`),
    );
    // Zoé's own booking on the same day is hers alone.
    await structured(f.t, zoe, "book_menu", {
      serviceId: f.menuDay,
      guests: { students: 1, staff: 0, externals: 0 },
      observation: "",
    });
    const { bookings } = await structured(f.t, zoe, "list_my_bookings");
    expect(bookings).toHaveLength(1);
    expect(bookings[0].observation).toBe("");
    expect(await f.camille.as.query(api.bookings.mine, {})).toEqual(camilleBefore);
  });
});

describe("MCP staff tools", () => {
  it("opens a menu day, fills it, publishes it and books on it, as the screens show", async () => {
    const f = await fixture();
    const key = await keyFor(f.t, f.staff.userId, ["staff:read", "staff:write"]);
    const { serviceIds } = await structured(f.t, key, "staff_create_draft_days", {
      restaurant: "pedagogique",
      dates: ["2026-10-08"],
      mode: "menu",
    });
    const [serviceId] = serviceIds;
    const day = { restaurant: "pedagogique", date: "2026-10-08" };
    const draft = await structured(f.t, key, "staff_get_day", day);
    expect(draft.day).toMatchObject({ status: "draft", missing: ["menu"] });

    await call(f.t, key, "staff_update_menu_day", {
      serviceId,
      menu: "Quiche, salade",
      theme: "Semaine lorraine",
      note: "",
      capacity: 12,
      closesAt: draft.day.closesAt,
      prices: draft.day.detail.prices,
    });
    await call(f.t, key, "staff_publish_day", { serviceId });
    const [account] = (await structured(f.t, key, "staff_search_accounts", { text: "zoe" }))
      .accounts;
    expect(account).toMatchObject({ id: f.zoe.userId, name: "Zoé Bernard" });
    const { bookingId } = await structured(f.t, key, "staff_add_booking", {
      serviceId,
      for: { account: account.id },
      guests: TWO_STUDENTS,
      observation: "",
    });
    await call(f.t, key, "staff_update_booking", {
      bookingId,
      guests: { students: 3, staff: 0, externals: 0 },
      observation: "Table près de la fenêtre",
    });

    const seen = await f.staff.as.query(api.services.forStaff, day);
    expect(await structured(f.t, key, "staff_get_day", day)).toEqual({ day: seen });
    expect(seen).toMatchObject({
      status: "open",
      theme: "Semaine lorraine",
      totals: { bookings: 1, seats: 3 },
      bookings: [{ id: bookingId, accountId: f.zoe.userId, name: "Zoé Bernard" }],
    });
    expect(await f.zoe.as.query(api.bookings.mine, {})).toMatchObject([
      { id: bookingId, status: "active" },
    ]);
    const range = { from: "2026-10-05" };
    expect(await structured(f.t, key, "staff_list_days", range)).toEqual({
      days: await f.staff.as.query(api.services.staffList, range),
    });

    await call(f.t, key, "staff_cancel_booking", { bookingId });
    expect(await structured(f.t, key, "staff_cancel_day", { serviceId })).toEqual({
      cancelledBookings: 0,
    });
  });

  it("runs a takeaway day: items, an order for someone without an account", async () => {
    const f = await fixture();
    const key = await keyFor(f.t, f.staff.userId, ["staff:read", "staff:write"]);
    const day = { restaurant: "aristide", date: "2026-10-07" };
    const { itemId } = await structured(f.t, key, "staff_add_item", {
      serviceId: f.itemsDay,
      name: "Salade",
      price: 300,
      stock: 4,
      optionGroups: [],
    });
    await call(f.t, key, "staff_update_item", {
      itemId,
      name: "Salade César",
      price: 350,
      stock: 6,
      optionGroups: [
        {
          id: "sauce",
          label: "Sauce",
          min: 1,
          max: 1,
          choices: [
            { id: "cesar", label: "César" },
            { id: "huile", label: "Huile d’olive" },
          ],
        },
      ],
    });
    await call(f.t, key, "staff_update_takeaway_day", {
      serviceId: f.itemsDay,
      theme: "Pique-nique",
      note: "Retrait à 12 h",
      closesAt: Date.parse("2026-10-07T07:00:00.000Z"),
    });
    const { bookingId } = await structured(f.t, key, "staff_add_order", {
      serviceId: f.itemsDay,
      for: { name: "Léa Petit", className: "1 CAP" },
      lines: [{ itemId, quantity: 1, selections: [{ groupId: "sauce", choiceIds: ["huile"] }] }],
      observation: "",
    });
    await call(f.t, key, "staff_update_order", {
      bookingId,
      lines: [{ itemId, quantity: 2, selections: [{ groupId: "sauce", choiceIds: ["cesar"] }] }],
      observation: "",
    });
    expect(await refusal(f.t, key, "staff_remove_item", { itemId })).toContain(
      refusedWith("itemOrdered"),
    );
    await call(f.t, key, "staff_remove_item", { itemId: f.itemId });

    const seen = itemsView(await f.staff.as.query(api.services.forStaff, day));
    expect(await structured(f.t, key, "staff_get_day", day)).toEqual({ day: seen });
    expect(seen).toMatchObject({
      theme: "Pique-nique",
      detail: { items: [{ id: itemId, name: "Salade César", stock: 6, ordered: 2 }] },
      bookings: [
        {
          id: bookingId,
          accountId: null,
          name: "Léa Petit",
          total: 700,
          lines: [{ choices: ["César"] }],
        },
      ],
    });
  });

  it("unpublishes a day nobody booked", async () => {
    const f = await fixture();
    const key = await keyFor(f.t, f.staff.userId, ["staff:write"]);
    await call(f.t, key, "staff_unpublish_day", { serviceId: f.menuDay });
    expect(
      await f.t.query(api.services.get, { restaurant: "pedagogique", date: "2026-10-06" }),
    ).toBe(null);
  });
});

describe("MCP admin tools", () => {
  it("lists the accounts, sets a role and changes a restaurant", async () => {
    const f = await fixture();
    const key = await keyFor(f.t, f.admin.userId, ["admin:read", "admin:write"]);
    expect(await structured(f.t, key, "admin_list_accounts")).toEqual({
      accounts: await f.admin.as.query(api.admin.accounts, {}),
    });
    await call(f.t, key, "admin_set_role", { userId: f.zoe.userId, role: "staff" });
    const zoeKey = await keyFor(f.t, f.zoe.userId, ["staff:read"]);
    await structured(f.t, zoeKey, "staff_search_accounts", { text: "camille" });

    await call(f.t, key, "admin_update_restaurant", {
      slug: "aristide",
      name: "Aristide Briand",
      description: "Vente à emporter",
      defaultPrices: { student: 500, staff: 650, external: 1000 },
    });
    expect(await f.t.query(api.restaurants.list, {})).toContainEqual(
      expect.objectContaining({ slug: "aristide", description: "Vente à emporter" }),
    );
    expect(
      await refusal(f.t, key, "admin_set_role", { userId: f.admin.userId, role: "user" }),
    ).toBe(`${refusedWith("lastAdmin")}: {"code":"lastAdmin"}`);
  });
});

describe("MCP connection through OAuth", () => {
  async function s256(verifier: string) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    return btoa(String.fromCodePoint(...new Uint8Array(digest)))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replaceAll("=", "");
  }

  it("connects an agent approved from a Convex Auth session, with the scopes it asked for", async () => {
    const t = mcpBackend();
    await t.mutation(internal.seed.restaurants);
    const florian = await signedIn(t, "admin", "Florian Durand");
    const redirectUri = "http://127.0.0.1:9999/callback";

    const metadata = await (await t.fetch("/.well-known/oauth-authorization-server")).json();
    const registration = await (
      await t.fetch(new URL(metadata.registration_endpoint).pathname, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_name: "Test client",
          redirect_uris: [redirectUri],
          token_endpoint_auth_method: "none",
        }),
      })
    ).json();

    const verifier = "test-verifier-test-verifier-test-verifier-0123456789";
    const authorizeUrl = new URL(metadata.authorization_endpoint);
    authorizeUrl.search = new URLSearchParams({
      response_type: "code",
      client_id: registration.client_id,
      redirect_uri: redirectUri,
      code_challenge: await s256(verifier),
      code_challenge_method: "S256",
      state: "xyz",
      scope: "bookings:read",
      resource: `${SITE}/mcp`,
    }).toString();
    const toConsent = await t.fetch(authorizeUrl.pathname + authorizeUrl.search, {
      redirect: "manual",
    });
    expect(toConsent.status).toBe(302);
    const consent = new URL(toConsent.headers.get("Location") ?? "");
    expect(consent.pathname).toMatch(/\/connect$/u);
    const requestId = consent.searchParams.get("request") ?? "";

    // Nobody signed in: no approval.
    await expect(t.action(api.mcp.authorize, { requestId, approve: true })).rejects.toThrow();

    const request = await florian.as.query(api.mcp.getAuthRequest, { requestId });
    expect(request).toMatchObject({
      clientName: "Test client",
      status: "pending",
      scopes: [{ name: "bookings:read" }],
    });
    const { redirectUrl } = await florian.as.action(api.mcp.authorize, {
      requestId,
      approve: true,
    });
    const back = new URL(redirectUrl ?? "");
    expect(back.searchParams.get("state")).toBe("xyz");

    const tokens = await (
      await t.fetch(new URL(metadata.token_endpoint).pathname, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: registration.client_id,
          code: back.searchParams.get("code") ?? "",
          code_verifier: verifier,
          redirect_uri: redirectUri,
          resource: `${SITE}/mcp`,
        }).toString(),
      })
    ).json();
    expect(tokens.refresh_token).toBeTypeOf("string");

    expect(await toolNames(t, tokens.access_token)).toEqual(TOOLS["bookings:read"]);
    expect(await structured(t, tokens.access_token, "list_my_bookings")).toEqual({ bookings: [] });

    const connections = await florian.as.query(api.mcp.listConnections, {});
    expect(connections).toHaveLength(1);
    const [connection] = connections;
    if (connection === undefined) throw new Error("No connection");
    await florian.as.mutation(api.mcp.revokeConnection, { id: connection.id });
    expect((await rpc(t, tokens.access_token, "tools/list")).status).toBe(401);
  });
});
