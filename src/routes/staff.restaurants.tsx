import { createFileRoute } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { RequireRole } from "@/features/session/RequireRole";
import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/staff/restaurants")({
  component: RestaurantsAdminPage,
});

function RestaurantsAdminPage() {
  return (
    <RequireRole atLeast="admin">
      <Page
        title={
          <FormattedMessage
            id="staff.restaurants.title"
            defaultMessage="Restaurants"
            description="titre de la page où un administrateur modifie les textes et les tarifs des restaurants"
          />
        }
      />
    </RequireRole>
  );
}
