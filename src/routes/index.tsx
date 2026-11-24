import { createFileRoute } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <main>
      <h1>
        <FormattedMessage
          id="home.title"
          defaultMessage="Réservations"
          description="titre de la page d'accueil"
        />
      </h1>
    </main>
  );
}
