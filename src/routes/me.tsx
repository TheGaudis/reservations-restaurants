import { createFileRoute } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { RequireRole } from "@/features/session/RequireRole";
import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/me")({
  component: AccountPage,
});

function AccountPage() {
  return (
    <RequireRole atLeast="user">
      <Page
        title={
          <FormattedMessage
            id="me.title"
            defaultMessage="Mon compte"
            description="titre de la page des réservations et du profil du compte"
          />
        }
      />
    </RequireRole>
  );
}
