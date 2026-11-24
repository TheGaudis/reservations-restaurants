import { createFileRoute } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { RequireRole } from "@/features/session/RequireRole";
import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/staff/users")({
  component: UsersPage,
});

function UsersPage() {
  return (
    <RequireRole atLeast="admin">
      <Page
        title={
          <FormattedMessage
            id="staff.users.title"
            defaultMessage="Comptes"
            description="titre de la page où un administrateur gère les comptes et leurs rôles"
          />
        }
      />
    </RequireRole>
  );
}
