import { useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";

import { hasRole, meQuery, type Role } from "@/features/session/me";
import { Alert } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

interface RequireRoleProps {
  atLeast: Role;
  children: ReactNode;
}

/**
 * Shows its children to an account that holds the role `atLeast` or a higher one, and says why to anyone else. It only spares a visitor a
 * screen that would fail: every function behind the screen checks the role on the server.
 */
export function RequireRole({ atLeast, children }: RequireRoleProps) {
  const { data: me } = useSuspenseQuery(meQuery);
  if (me === null) {
    return (
      <Page
        title={
          <FormattedMessage
            id="session.signInRequired.title"
            defaultMessage="Connexion requise"
            description="titre de la page affichée à un visiteur non connecté sur une page réservée aux comptes"
          />
        }
      >
        <Alert tone="warning">
          <FormattedMessage
            id="session.signInRequired.text"
            defaultMessage="Connectez-vous pour accéder à cette page."
            description="message affiché à un visiteur non connecté sur une page réservée aux comptes"
          />
        </Alert>
      </Page>
    );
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
  return children;
}
