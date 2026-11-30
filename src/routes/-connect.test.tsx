import type { QueryClient } from "@tanstack/react-query";
import { ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  authRequestQuery,
  connectionsQuery,
  type AuthRequest,
} from "@/features/connect/connect-query";
import { leaveFor } from "@/features/connect/leave";
import type { Role } from "@/features/session/me";
import { record } from "@/telemetry";
import { TEST_NOW } from "@/test/clock";
import { authRequest, CONNECTIONS, MCP_ENDPOINT } from "@/test/connect";
import { mockMutations } from "@/test/mutations";
import { renderRoute } from "@/test/render";
import { sessionCache } from "@/test/session";

// Tests run inside a frame of the runner: the framing check is driven by each test instead.
const framing = vi.hoisted(() => ({ framed: false }));
vi.mock(import("@/features/connect/use-framed"), () => ({ useFramed: () => framing.framed }));
// The real one would leave the test page.
vi.mock(import("@/features/connect/leave"), () => ({ leaveFor: vi.fn() }));
vi.mock(import("@/telemetry"), async (original) => ({ ...(await original()), record: vi.fn() }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
  framing.framed = false;
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.mocked(leaveFor).mockClear();
  vi.mocked(record).mockClear();
});

const URL_OF_REQUEST = "/connect?request=req-1";
const AGENT_ANSWER = "https://claude.ai/api/mcp/auth_callback?code=abc&state=xyz";

function withRequest(who: Role | null, request: AuthRequest | null = authRequest()): QueryClient {
  const cache = sessionCache(who);
  cache.setQueryData(authRequestQuery("req-1").queryKey, request);
  return cache;
}

/** Replaces the actions of the Convex client; records each call by function name. */
function mockActions(answer: () => Promise<unknown>) {
  const calls: Array<[string, unknown]> = [];
  vi.spyOn(ConvexReactClient.prototype, "action").mockImplementation((...call) => {
    calls.push([getFunctionName(call[0]), call[1]]);
    return answer();
  });
  return calls;
}

describe("consent page", () => {
  it("sends a visitor to sign in, to come back to the same request", async () => {
    const { router } = await renderRoute(URL_OF_REQUEST, withRequest(null));
    await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
    expect(router.state.location.search).toEqual({ redirect: URL_OF_REQUEST });
  });

  it("shows who asks, where the answer goes and which account it connects", async () => {
    const { screen } = await renderRoute(URL_OF_REQUEST, withRequest("user"));
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("heading", { level: 1, name: "Connecter un agent IA" }))
      .toBeVisible();
    await expect.element(main.getByText("Claude", { exact: true })).toBeVisible();
    await expect
      .element(main.getByText("Nom donné par l'agent lui-même, non vérifié."))
      .toBeVisible();
    await expect.element(main.getByText("claude.ai", { exact: true })).toBeVisible();
    await expect.element(main.getByText("Camille Martin (user@example.test)")).toBeVisible();
  });

  const LABELS = [
    "Voir les restaurants, les jours ouverts et vos réservations",
    "Réserver, commander, modifier ou annuler vos réservations",
    "Voir tous les jours, brouillons compris, les réservations de chacun et les comptes",
    "Créer, modifier, publier ou annuler des jours, gérer les plats et les réservations de chacun",
    "Voir la liste des comptes",
    "Changer le rôle d'un compte et les informations d'un restaurant",
  ];

  // Each row: its label, whether it is marked not available, whether it warns of a write.
  it.each([
    ["user", [true, true, false, false, false, false], [false, true, false, false, false, false]],
    ["staff", [true, true, true, true, false, false], [false, true, false, true, false, false]],
    ["admin", [true, true, true, true, true, true], [false, true, false, true, false, true]],
  ] as const)(
    "for %s, grants only what the role allows, and warns of each write",
    async (who, granted, warns) => {
      const { screen } = await renderRoute(URL_OF_REQUEST, withRequest(who));
      const list = screen.getByRole("region", { name: "Ce qu'il demande" }).getByRole("listitem");
      await expect.element(list).toHaveLength(6);
      const rows = list
        .elements()
        .map((row) => [
          row.firstElementChild?.textContent,
          !row.textContent.includes("Non disponible pour votre compte : ne donne rien à l'agent."),
          row.textContent.includes("L'agent pourra modifier des données en votre nom."),
        ]);
      expect(rows).toStrictEqual(
        LABELS.map((label, index) => [label, granted[index], warns[index]]),
      );
    },
  );

  it("shows the name of a scope it does not know", async () => {
    const request = authRequest({ scopes: [{ name: "account:read", description: "Voir" }] });
    const { screen } = await renderRoute(URL_OF_REQUEST, withRequest("user", request));
    const list = screen.getByRole("region", { name: "Ce qu'il demande" }).getByRole("listitem");
    await expect.element(list).toHaveTextContent("account:read");
  });

  it("approves, then sends the browser back to the agent", async () => {
    const calls = mockActions(() => Promise.resolve({ redirectUrl: AGENT_ANSWER }));
    const { screen } = await renderRoute(URL_OF_REQUEST, withRequest("user"));
    await screen.getByRole("button", { name: "Autoriser" }).click();
    await expect
      .poll(() => calls)
      .toEqual([["mcp:authorize", { requestId: "req-1", approve: true }]]);
    await expect.poll(() => vi.mocked(leaveFor).mock.calls).toEqual([[AGENT_ANSWER]]);
    expect(vi.mocked(record).mock.calls).toEqual([
      [
        "agent_allowed",
        {
          client: "Claude",
          scopes: authRequest()
            .scopes.map((scope) => scope.name)
            .join(" "),
        },
      ],
    ]);
    await expect
      .element(screen.getByText("Réponse enregistrée. Retour vers votre agent…"))
      .toBeVisible();
  });

  it("refuses, then sends the browser back to the agent", async () => {
    const denied = "https://claude.ai/api/mcp/auth_callback?error=access_denied";
    const calls = mockActions(() => Promise.resolve({ redirectUrl: denied }));
    const { screen } = await renderRoute(URL_OF_REQUEST, withRequest("user"));
    await screen.getByRole("button", { name: "Refuser" }).click();
    await expect
      .poll(() => calls)
      .toEqual([["mcp:authorize", { requestId: "req-1", approve: false }]]);
    await expect.poll(() => vi.mocked(leaveFor).mock.calls).toEqual([[denied]]);
    expect(vi.mocked(record).mock.calls[0]?.[0]).toBe("agent_refused");
  });

  it("says when the answer is refused, and stays on the page", async () => {
    mockActions(() => Promise.reject(new Error("This request has expired.")));
    const { screen } = await renderRoute(URL_OF_REQUEST, withRequest("user"));
    await screen.getByRole("button", { name: "Autoriser" }).click();
    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent(
        "La réponse n'a pas pu être envoyée. La demande a peut-être expiré : recommencez depuis votre agent.",
      );
    expect(leaveFor).not.toHaveBeenCalled();
    await expect.element(screen.getByRole("button", { name: "Autoriser" })).toBeEnabled();
  });

  it.each([
    ["an unknown or expired request", null],
    [
      "a device request",
      authRequest({ kind: "device", redirectUri: undefined, userCode: "ABCD-EFGH" }),
    ],
  ])("shows a dead end for %s, with the way home", async (_, request) => {
    const { screen } = await renderRoute(URL_OF_REQUEST, withRequest("user", request));
    await expect
      .element(
        screen.getByText(
          "Cette demande de connexion n'existe pas ou a expiré. Recommencez depuis votre agent.",
        ),
      )
      .toBeVisible();
    await expect.element(screen.getByRole("link", { name: "Revenir à l'accueil" })).toBeVisible();
    await expect.element(screen.getByRole("button", { name: "Autoriser" })).not.toBeInTheDocument();
  });

  it("shows a dead end for a request already answered", async () => {
    const request = authRequest({ status: "approved" });
    const { screen } = await renderRoute(URL_OF_REQUEST, withRequest("user", request));
    await expect
      .element(screen.getByText(/^Cette demande a déjà reçu une réponse\./u))
      .toBeVisible();
    await expect.element(screen.getByRole("button", { name: "Autoriser" })).not.toBeInTheDocument();
  });

  it("shows a dead end without a request, without asking to sign in", async () => {
    const { screen, router } = await renderRoute("/connect", sessionCache(null));
    await expect
      .element(screen.getByText(/^Cette demande de connexion n'existe pas/u))
      .toBeVisible();
    expect(router.state.location.pathname).toBe("/connect");
  });

  it("refuses to show the request inside a frame", async () => {
    framing.framed = true;
    const { screen } = await renderRoute(URL_OF_REQUEST, withRequest("user"));
    await expect
      .element(screen.getByText(/^Cette page ne peut pas s'afficher à l'intérieur d'une autre\./u))
      .toBeVisible();
    await expect.element(screen.getByRole("button", { name: "Autoriser" })).not.toBeInTheDocument();
    await expect.element(screen.getByText("Claude", { exact: true })).not.toBeInTheDocument();
  });
});

describe("connected agents on the account page", () => {
  it("gives the address of the server and says when no agent is connected", async () => {
    const { screen } = await renderRoute("/me", sessionCache("user"));
    const section = screen.getByRole("region", { name: "Agents IA connectés" });
    await expect.element(section.getByText(MCP_ENDPOINT)).toBeVisible();
    await expect
      .element(section.getByText("Aucun agent n'est connecté à votre compte."))
      .toBeVisible();
  });

  it("lists each agent with what it may do and since when", async () => {
    const cache = sessionCache("user");
    cache.setQueryData(connectionsQuery.queryKey, CONNECTIONS);
    const { screen } = await renderRoute("/me", cache);
    const rows = screen
      .getByRole("region", { name: "Agents IA connectés" })
      .getByRole("listitem")
      .filter({ hasText: "Connecté le" });
    await expect.element(rows).toHaveLength(2);
    const claude = rows.filter({ hasText: "Claude" });
    expect(
      claude
        .getByRole("listitem")
        .elements()
        .map((scope) => scope.textContent),
    ).toStrictEqual([
      "Voir les restaurants, les jours ouverts et vos réservations",
      "Réserver, commander, modifier ou annuler vos réservations",
    ]);
    await expect
      .element(
        claude.getByText(
          /^Connecté le vendredi 25\sseptembre\s2026 · dernière utilisation le dimanche 4\soctobre\s2026$/u,
        ),
      )
      .toBeVisible();
    await expect
      .element(
        rows
          .filter({ hasText: "ChatGPT" })
          .getByText(/^Connecté le samedi 3\soctobre\s2026 · pas encore utilisé$/u),
      )
      .toBeVisible();
  });

  it("disconnects an agent after a second click", async () => {
    const cache = sessionCache("user");
    cache.setQueryData(connectionsQuery.queryKey, CONNECTIONS);
    const calls = mockMutations();
    const { screen } = await renderRoute("/me", cache);
    const claude = screen
      .getByRole("region", { name: "Agents IA connectés" })
      .getByRole("listitem")
      .filter({ hasText: "Connecté le" })
      .filter({ hasText: "Claude" });
    await claude.getByRole("button", { name: "Déconnecter" }).click();
    expect(calls).toEqual([]);
    await claude
      .getByRole("button", { name: "Déconnecter Claude : il n'aura plus accès à votre compte" })
      .click();
    await expect.poll(() => calls).toEqual([["mcp:revokeConnection", { id: "grant-1" }]]);
    await expect
      .element(screen.getByText("Claude n'a plus accès à votre compte."))
      .toBeInTheDocument();
  });
});
