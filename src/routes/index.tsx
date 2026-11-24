import { createFileRoute } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <Page
      title={
        <FormattedMessage
          id="home.title"
          defaultMessage="Réservations"
          description="titre de la page d'accueil"
        />
      }
    />
  );
}
