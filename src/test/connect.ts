import type { AuthRequest, Connection } from "@/features/connect/connect-query";
import { TEST_NOW } from "@/test/clock";

/** The address `mcp.endpoint` answers in tests and stories. */
export const MCP_ENDPOINT = "https://backend.example.test/mcp";

const ALL_SCOPES = [
  "bookings:read",
  "bookings:write",
  "staff:read",
  "staff:write",
  "admin:read",
  "admin:write",
];

/** A pending request of an agent, as `mcp.getAuthRequest` answers it; every scope asked unless `scopes`. */
export function authRequest(patch: Partial<AuthRequest> = {}): AuthRequest {
  return {
    serverName: "Réservations",
    kind: "redirect",
    clientId: "client-1",
    clientName: "Claude",
    clientUri: undefined,
    logoUri: undefined,
    redirectUri: "https://claude.ai/api/mcp/auth_callback",
    userCode: undefined,
    status: "pending",
    scopes: ALL_SCOPES.map((name) => ({ name, description: name })),
    ...patch,
  };
}

const DAY = 24 * 60 * 60 * 1000;

/** Two connected agents: one used yesterday, one never used. */
export const CONNECTIONS: Connection[] = [
  {
    id: "grant-1",
    kind: "oauth",
    name: "Claude",
    clientId: "client-1",
    scopes: ["bookings:read", "bookings:write"],
    createdAt: TEST_NOW - 10 * DAY,
    lastUsedAt: TEST_NOW - DAY,
  },
  {
    id: "grant-2",
    kind: "oauth",
    name: "ChatGPT",
    clientId: "client-2",
    scopes: ["bookings:read"],
    createdAt: TEST_NOW - 2 * DAY,
    lastUsedAt: undefined,
  },
];
