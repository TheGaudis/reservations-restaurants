import { AgentConnections } from "@/features/connect/AgentConnections";
import { CONNECTIONS, MCP_ENDPOINT } from "@/test/connect";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: AgentConnections,
  args: {
    connections: CONNECTIONS,
    endpoint: MCP_ENDPOINT,
    revoking: null,
    onRevoke: () => {
      // A story keeps its agents.
    },
  },
});

/** Two agents, one never used. */
export const Connected = meta.story();

/** No agent yet: the address and the empty list. */
export const Empty = meta.story({ args: { connections: [] } });

/** One being disconnected. */
export const Revoking = meta.story({ args: { revoking: "grant-1" } });
