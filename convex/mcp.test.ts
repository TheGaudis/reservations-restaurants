import { register as registerMcp } from "@convex-dev/mcp/test";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { mcp } from "./mcp.ts";
import { backend, signedIn, type Backend } from "./test.setup.ts";

const SITE = "https://backend.example.site";

function mcpBackend() {
  const t = backend();
  vi.stubEnv("CONVEX_SITE_URL", SITE);
  registerMcp(t);
  return t;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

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

async function s256(verifier: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return btoa(String.fromCodePoint(...new Uint8Array(digest)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

describe("MCP endpoint (spike)", () => {
  it("passes the component's own lint", () => {
    expect(mcp.lint()).toEqual([]);
  });

  it("refuses a call without a credential and points at the discovery document", async () => {
    const t = mcpBackend();
    const response = await rpc(t, null, "tools/list");
    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toContain("resource_metadata=");
  });

  it("answers a tool call as the account an API key was made for", async () => {
    const t = mcpBackend();
    const camille = await signedIn(t, "user", "Camille Martin");
    await signedIn(t, "admin", "Florian Durand");
    const { apiKey } = await t.action(internal.mcp.createApiKeyForUser, { userId: camille.userId });

    const list = await (await rpc(t, apiKey, "tools/list")).json();
    expect(list.result.tools.map((tool: { name: string }) => tool.name)).toEqual([
      "get_my_account",
    ]);

    const call = await (
      await rpc(t, apiKey, "tools/call", { name: "get_my_account", arguments: {} })
    ).json();
    expect(call.result.structuredContent).toEqual({ name: "Camille Martin", role: "user" });
  });

  it("connects an agent through OAuth, approved from a Convex Auth session", async () => {
    const t = mcpBackend();
    const florian = await signedIn(t, "admin", "Florian Durand");
    const redirectUri = "http://127.0.0.1:9999/callback";

    const metadata = await (await t.fetch("/.well-known/oauth-authorization-server")).json();
    const registration = await (
      await t.fetch(new URL(metadata.registration_endpoint).pathname, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_name: "Spike client",
          redirect_uris: [redirectUri],
          token_endpoint_auth_method: "none",
        }),
      })
    ).json();

    const verifier = "spike-verifier-spike-verifier-spike-verifier-0123456789";
    const authorizeUrl = new URL(metadata.authorization_endpoint);
    authorizeUrl.search = new URLSearchParams({
      response_type: "code",
      client_id: registration.client_id,
      redirect_uri: redirectUri,
      code_challenge: await s256(verifier),
      code_challenge_method: "S256",
      state: "xyz",
      resource: `${SITE}/mcp`,
    }).toString();
    const toConsent = await t.fetch(authorizeUrl.pathname + authorizeUrl.search, {
      redirect: "manual",
    });
    expect(toConsent.status).toBe(302);
    const consent = new URL(toConsent.headers.get("Location") ?? "");
    expect(consent.pathname).toMatch(/\/connect$/);
    const requestId = consent.searchParams.get("request") ?? "";

    // Nobody signed in: no approval.
    await expect(t.action(api.mcp.authorize, { requestId, approve: true })).rejects.toThrow();

    const request = await florian.as.query(api.mcp.getAuthRequest, { requestId });
    expect(request).toMatchObject({ clientName: "Spike client", status: "pending" });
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

    const call = await (
      await rpc(t, tokens.access_token, "tools/call", { name: "get_my_account", arguments: {} })
    ).json();
    expect(call.result.structuredContent).toEqual({ name: "Florian Durand", role: "admin" });

    const connections = await florian.as.query(api.mcp.listConnections, {});
    expect(connections).toHaveLength(1);
    const [connection] = connections;
    if (connection === undefined) throw new Error("No connection");
    await florian.as.mutation(api.mcp.revokeConnection, { id: connection.id });
    expect((await rpc(t, tokens.access_token, "tools/list")).status).toBe(401);
  });
});
