import { useSuspenseQuery } from "@tanstack/react-query";
import { Navigate, useLocation, useMatch } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";

import { hasRole, meQuery, type Me, type Role } from "@/features/session/me";
import { useSession } from "@/features/session/session-context";
import { PagePending } from "@/features/shell/PagePending";
import { Alert } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

interface RequireRoleProps {
  atLeast: Role;
  /** The screen, or a function of the signed-in account that renders it. */
  children: ReactNode | ((me: Me) => ReactNode);
}

/**
 * Shows its children to an account that holds the role `atLeast` or a higher one, sends a visitor to sign in and
 * back, and tells an account without the role why. It only spares a screen that would fail: every function behind
 * the screen checks the role on the server.
 */
export function RequireRole({ atLeast, children }: RequireRoleProps) {
  const { data: me } = useSuspenseQuery(meQuery);
  const session = useSession();
  // Path and search of this page, for the sign-in page to come back to.
  const here = useLocation({ select: (location) => location.href });
  // While the router leaves this page (to sign in, or to the home page after a sign-out), React may render it once
  // more with the next location. A redirect from there would go to sign-in instead, or nest the sign-in page in its
  // own `redirect` again and again.
  const ownPath = useMatch({ strict: false, select: (match) => match.pathname });
  const leaving = useLocation({
    select: (location) =>
      location.pathname !== ownPath && !location.pathname.startsWith(`${ownPath}/`),
  });
  if (me === null) {
    // A reload of a reserved page while the stored session is checked, or a page on its way out.
    if (session.loading || leaving) return <PagePending />;
    // Here and not in `beforeLoad`: the account comes from a live query, and a sign-out lands here too.
    return <Navigate to="/sign-in" search={{ redirect: here }} replace />;
  }
  if (!hasRole(me.role, atLeast)) {
    return (
      <Page
        title={
          <FormattedMessage
            id="session.forbidden.title"
            defaultMessage="Accès réservé"
            description="titre de la page affichée à un compte qui n'a pas le rôle demandé"
          />
        }
      >
        <Alert tone="warning">
          <FormattedMessage
            id="session.forbidden.text"
            defaultMessage="Votre compte n'a pas accès à cette page."
            description="message affiché à un compte qui n'a pas le rôle demandé par la page"
          />
        </Alert>
      </Page>
    );
  }
  return typeof children === "function" ? children(me) : children;
}
