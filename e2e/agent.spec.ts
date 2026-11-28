import { createHash, randomBytes, randomUUID } from "node:crypto";

import type { APIRequestContext, Page } from "@playwright/test";
import * as v from "valibot";

import { formatLongDate } from "@/intl/dates";

import { openAgendaAt } from "./agenda";
import {
  backendVariable,
  convexRun,
  createAccount,
  openTestDay,
  PASSWORD,
  signIn,
  unusedDay,
} from "./backend";
import { expect, test } from "./fixtures";

// Sessions are checked against the real clock of the backend, and so is the closing time of a day.
test.use({ fixedTime: null });

// An agent on the person's machine, as Claude Code or another MCP client: it waits for the answer on a loopback
// port. Nothing listens there; the page routes it.
const REDIRECT_URI = "http://127.0.0.1:47613/callback";
const SCOPES = "bookings:read bookings:write";

const DINER_TOOLS = [
  "book_menu",
  "cancel_my_booking",
  "change_my_booking",
  "change_my_order",
  "get_day",
  "list_my_bookings",
  "list_open_days",
  "list_restaurants",
  "place_order",
];

const Discovery = v.object({
  authorization_endpoint: v.string(),
  token_endpoint: v.string(),
  registration_endpoint: v.string(),
});
type Discovery = v.InferOutput<typeof Discovery>;
const Registration = v.object({ client_id: v.string() });
const Tokens = v.object({ access_token: v.string(), refresh_token: v.string() });
const ToolList = v.object({ result: v.object({ tools: v.array(v.object({ name: v.string() })) }) });
const ToolCall = v.object({
  // A tool that answers with a sentence has no structured content.
  result: v.object({
    isError: v.optional(v.boolean()),
    structuredContent: v.optional(v.unknown()),
  }),
});
const OpenDays = v.object({
  days: v.array(v.object({ id: v.string(), detail: v.object({ mode: v.string() }) })),
});

interface Agent {
  name: string;
  clientId: string;
  verifier: string;
  state: string;
  /** Where the browser goes to ask the person. */
  authorizeUrl: string;
}

/** What an MCP client does before it opens the browser: discovery, dynamic registration, a PKCE challenge. */
async function registerAgent(request: APIRequestContext, discovery: Discovery): Promise<Agent> {
  const name = `Agent e2e ${randomUUID().slice(0, 8)}`;
  const registration = await request.post(discovery.registration_endpoint, {
    data: { client_name: name, redirect_uris: [REDIRECT_URI], token_endpoint_auth_method: "none" },
  });
  expect(registration.ok()).toBe(true);
  const { client_id: clientId } = v.parse(Registration, await registration.json());
  const verifier = randomBytes(32).toString("base64url");
  const state = randomUUID();
  const url = new URL(discovery.authorization_endpoint);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    state,
    scope: SCOPES,
    resource: endpoint(),
  }).toString();
  return { name, clientId, verifier, state, authorizeUrl: url.href };
}

/** The address of the MCP server, as `/me` shows it. */
function endpoint(): string {
  return v.parse(v.string(), JSON.parse(convexRun("mcp:endpoint", {})));
}

async function discover(request: APIRequestContext): Promise<Discovery> {
  const response = await request.get(
    new URL("/.well-known/oauth-authorization-server", endpoint()).href,
  );
  expect(response.ok()).toBe(true);
  return v.parse(Discovery, await response.json());
}

/**
 * The backend sends the person to `/connect` at its `SITE_URL`, which on a developer's backend is the dev server:
 * its answer is passed on with the same page of the site these tests serve instead (Playwright does not route the
 * request a redirect leads to). The agent's loopback address gets a blank page. Returns the URL the browser reached
 * there.
 */
async function routeAgentPages(page: Page, discovery: Discovery): Promise<() => URL | null> {
  const consent = `${backendVariable("SITE_URL")}/connect?`;
  const site = new URL("./connect", test.info().project.use.baseURL).href;
  await page.route(
    (url) => url.href.startsWith(`${discovery.authorization_endpoint}?`),
    async (route) => {
      const response = await route.fetch({ maxRedirects: 0 });
      expect(response.status()).toBe(302);
      const location = response.headers()["location"] ?? "";
      expect(location.startsWith(consent), `${location} is the consent page`).toBe(true);
      await route.fulfill({
        status: 302,
        headers: { Location: `${site}${new URL(location).search}` },
      });
    },
  );
  let callback: URL | null = null;
  await page.route(
    (url) => url.href.startsWith(`${REDIRECT_URI}?`),
    async (route) => {
      callback = new URL(route.request().url());
      await route.fulfill({ contentType: "text/html", body: "<title>Agent</title><p>Connected" });
    },
  );
  return () => callback;
}

/** The query of the address the browser was sent back to, once it lands on the agent's loopback page. */
async function answerOf(page: Page, callback: () => URL | null): Promise<URLSearchParams> {
  await page.waitForURL((url) => url.href.startsWith(`${REDIRECT_URI}?`));
  const url = callback();
  if (url === null) throw new Error("The agent's address was not reached");
  return url.searchParams;
}

async function rpc(
  request: APIRequestContext,
  token: string,
  method: string,
  params: Record<string, unknown> = {},
) {
  return await request.post(endpoint(), {
    headers: {
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-06-18",
      Authorization: `Bearer ${token}`,
    },
    data: { jsonrpc: "2.0", id: 1, method, params },
  });
}

/** What a tool returned; fails the test on an HTTP or a tool error. */
async function callTool(
  request: APIRequestContext,
  token: string,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  const response = await rpc(request, token, "tools/call", { name, arguments: args });
  expect(response.status()).toBe(200);
  const { result } = v.parse(ToolCall, await response.json());
  expect(result.isError ?? false, `${name} failed: ${JSON.stringify(result)}`).toBe(false);
  return result.structuredContent;
}

test("a person connects an agent, which books and cancels through its tools, then disconnects it", async ({
  page,
  request,
}) => {
  const email = `agent.${randomUUID()}@e2e.example`;
  await createAccount(page, email);
  // A booking carries the name of the account: the agent cannot set it.
  await page.getByRole("textbox", { name: "Nom et prénom" }).fill("Inès Haas");
  await page.getByRole("radio", { name: "Élève" }).click();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Profil enregistré.")).toBeVisible();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();

  const discovery = await discover(request);
  const agent = await registerAgent(request, discovery);
  const callback = await routeAgentPages(page, discovery);

  // Signed out, the consent page sends to sign in first, and back.
  await page.goto(agent.authorizeUrl);
  await expect(page.getByRole("heading", { level: 1, name: "Connexion" })).toBeVisible();
  await signIn(page, email, PASSWORD);
  await expect(
    page.getByRole("heading", { level: 1, name: "Connecter un agent IA" }),
  ).toBeVisible();
  const main = page.getByRole("main");
  await expect(main.getByText(agent.name, { exact: true })).toBeVisible();
  await expect(main.getByText("Nom donné par l'agent lui-même, non vérifié.")).toBeVisible();
  await expect(main.getByText("127.0.0.1:47613", { exact: true })).toBeVisible();
  await expect(main.getByText(`Inès Haas (${email})`)).toBeVisible();
  const scopes = main.getByRole("region", { name: "Ce qu'il demande" }).getByRole("listitem");
  await expect(scopes).toHaveCount(2);
  await expect(scopes.nth(0)).toHaveText(
    "Voir les restaurants, les jours ouverts et vos réservations",
  );
  await expect(scopes.nth(1)).toContainText(
    "Réserver, commander, modifier ou annuler vos réservations",
  );
  await expect(scopes.nth(1)).toContainText("L'agent pourra modifier des données en votre nom.");
  await expect(scopes.nth(0)).not.toContainText("L'agent pourra modifier");

  await main.getByRole("button", { name: "Autoriser" }).click();
  const back = await answerOf(page, callback);
  expect(back.get("state")).toBe(agent.state);
  const code = back.get("code");
  if (code === null) throw new Error(`No code in the answer: ${back.toString()}`);

  // The agent, on its own: the code for tokens, then its tools.
  const exchange = await request.post(discovery.token_endpoint, {
    form: {
      grant_type: "authorization_code",
      client_id: agent.clientId,
      code,
      code_verifier: agent.verifier,
      redirect_uri: REDIRECT_URI,
      resource: endpoint(),
    },
  });
  expect(exchange.ok()).toBe(true);
  const tokens = v.parse(Tokens, await exchange.json());
  const token = tokens.access_token;

  const list = await rpc(request, token, "tools/list");
  expect(list.status()).toBe(200);
  const names = v.parse(ToolList, await list.json()).result.tools.map((tool) => tool.name);
  expect(names.toSorted()).toStrictEqual(DINER_TOOLS);

  // A day of the Restaurant Pédagogique no other test books, found and booked by the agent.
  const day = unusedDay();
  openTestDay("pedagogique", day);
  const open = v.parse(
    OpenDays,
    await callTool(request, token, "list_open_days", {
      restaurant: "pedagogique",
      from: day,
      to: day,
    }),
  );
  expect(open.days).toHaveLength(1);
  const [service] = open.days;
  if (service === undefined) throw new Error(`${day} is not open`);
  expect(service.detail.mode).toBe("menu");
  const serviceId = service.id;
  await callTool(request, token, "book_menu", {
    serviceId,
    guests: { students: 1, staff: 0, externals: 0 },
    observation: "",
  });

  // The person sees the booking the agent made, and sees it go when the agent cancels it.
  const date = formatLongDate(day);
  await openAgendaAt(page, "pedagogique", day);
  const upcoming = page
    .getByRole("region", { name: "Vos réservations" })
    .getByRole("listitem")
    .filter({ hasText: date });
  await expect(upcoming).toHaveCount(1);
  await expect(upcoming.getByText(/^1 place · 4,95\s€ sur place$/u)).toBeVisible();
  await callTool(request, token, "cancel_my_booking", { serviceId });
  await expect(upcoming).toHaveCount(0);

  // `/me` lists the agent with what it may do; disconnecting it takes two clicks and ends its access.
  await page.getByRole("link", { name: "Mon compte" }).click();
  const agents = page.getByRole("region", { name: "Agents IA connectés" });
  await expect(agents.getByText(endpoint(), { exact: true })).toBeVisible();
  const row = agents.getByRole("listitem").filter({ hasText: agent.name });
  await expect(row).toHaveCount(1);
  await expect(
    row.getByText("Voir les restaurants, les jours ouverts et vos réservations"),
  ).toBeVisible();
  await expect(
    row.getByText("Réserver, commander, modifier ou annuler vos réservations"),
  ).toBeVisible();
  await expect(row.getByText(/· dernière utilisation le /u)).toBeVisible();
  await row.getByRole("button", { name: "Déconnecter" }).click();
  await row
    .getByRole("button", {
      name: `Déconnecter ${agent.name} : il n'aura plus accès à votre compte`,
    })
    .click();
  await expect(page.getByText(`${agent.name} n'a plus accès à votre compte.`)).toBeVisible();
  await expect(agents.getByText("Aucun agent n'est connecté à votre compte.")).toBeVisible();

  expect((await rpc(request, token, "tools/list")).status()).toBe(401);
});

test("a person refuses an agent: it gets access_denied and nothing is connected", async ({
  page,
  request,
}) => {
  await createAccount(page, `refus.${randomUUID()}@e2e.example`);
  const discovery = await discover(request);
  const agent = await registerAgent(request, discovery);
  const callback = await routeAgentPages(page, discovery);

  await page.goto(agent.authorizeUrl);
  const main = page.getByRole("main");
  await expect(main.getByText(agent.name, { exact: true })).toBeVisible();
  await main.getByRole("button", { name: "Refuser" }).click();
  const back = await answerOf(page, callback);
  expect(back.get("error")).toBe("access_denied");
  expect(back.get("state")).toBe(agent.state);
  expect(back.has("code")).toBe(false);

  await page.goto("./me");
  const agents = page.getByRole("region", { name: "Agents IA connectés" });
  await expect(agents.getByText("Aucun agent n'est connecté à votre compte.")).toBeVisible();
});
