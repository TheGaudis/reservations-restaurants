import { useConvexAction } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { authRequestQuery } from "@/features/connect/connect-query";
import { ConnectDeadEnd } from "@/features/connect/ConnectDeadEnd";
import { ConsentRequest } from "@/features/connect/ConsentRequest";
import { leaveFor } from "@/features/connect/leave";
import { useFramed } from "@/features/connect/use-framed";
import type { Me } from "@/features/session/me";
import { RequireRole } from "@/features/session/RequireRole";
import { record } from "@/telemetry";
import { Alert } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

// The consent page of the MCP server: an agent sends the person here with `request`, the id of its pending request.
export const Route = createFileRoute("/connect")({
  validateSearch: v.object({
    request: v.fallback(v.optional(v.pipe(v.string(), v.minLength(1))), undefined),
  }),
  loaderDeps: ({ search }) => ({ request: search.request }),
  loader: async ({ context, deps }) => {
    if (deps.request === undefined) return;
    await context.queryClient.ensureQueryData(authRequestQuery(deps.request));
  },
  component: ConnectPage,
});

function ConnectFrame({ children }: { children: ReactNode }) {
  return (
    <Page
      title={
        <FormattedMessage
          id="connect.title"
          defaultMessage="Connecter un agent IA"
          description="titre de la page où l'on autorise ou refuse un agent IA qui demande l'accès au compte"
        />
      }
    >
      {children}
    </Page>
  );
}

function ConnectPage() {
  const framed = useFramed();
  const { request } = Route.useSearch();
  if (framed || request === undefined) {
    return (
      <ConnectFrame>
        <ConnectDeadEnd reason={framed ? "framed" : "invalid"} />
      </ConnectFrame>
    );
  }
  // A visitor signs in first and comes back here, `request` included.
  return (
    <RequireRole atLeast="user">{(me) => <Connect me={me} requestId={request} />}</RequireRole>
  );
}

const leavingText = defineMessage({
  id: "connect.leaving",
  defaultMessage: "Réponse enregistrée. Retour vers votre agent…",
  description:
    "page d'autorisation d'un agent IA, après la réponse, pendant que le navigateur retourne vers l'agent",
});

function Connect({ me, requestId }: { me: Me; requestId: string }) {
  const intl = useIntl();
  const { data: request } = useSuspenseQuery(authRequestQuery(requestId));
  const authorize = useConvexAction(api.mcp.authorize);
  const decide = useMutation({
    mutationFn: (answer: { requestId: string; approve: boolean }) => authorize(answer),
    onSuccess: ({ redirectUrl }, { approve }) => {
      record(approve ? "agent_allowed" : "agent_refused", {
        client: request?.clientName ?? "",
        scopes: request === null ? "" : request.scopes.map((scope) => scope.name).join(" "),
      });
      if (redirectUrl !== null) leaveFor(redirectUrl);
    },
  });
  // The answer is stored before the action returns: the live request may already say so while it is pending.
  const waiting = request !== null && request.kind === "redirect" && request.status === "pending";
  if (decide.isSuccess || (decide.isPending && !waiting)) {
    return (
      <ConnectFrame>
        <Alert tone="success" live="status">
          {intl.formatMessage(leavingText)}
        </Alert>
      </ConnectFrame>
    );
  }
  if (request === null || request.kind !== "redirect") {
    return (
      <ConnectFrame>
        <ConnectDeadEnd reason="invalid" />
      </ConnectFrame>
    );
  }
  if (!waiting) {
    return (
      <ConnectFrame>
        <ConnectDeadEnd reason="answered" />
      </ConnectFrame>
    );
  }
  return (
    <ConnectFrame>
      <ConsentRequest
        request={request}
        me={me}
        deciding={decide.isPending ? decide.variables.approve : null}
        failed={decide.isError}
        onDecide={(approve) => {
          decide.mutate({ requestId, approve });
        }}
      />
    </ConnectFrame>
  );
}
