import { createFileRoute } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/staff/")({
  component: StaffDashboardPage,
});

function StaffDashboardPage() {
  return (
    <Page
      title={
        <FormattedMessage
          id="staff.dashboard.title"
          defaultMessage="Équipe"
          description="titre du tableau de bord de l'équipe"
        />
      }
    />
  );
}
