import { Button } from "@/ui/button/Button";
import { Alert, Banner as ConfigBanner, Note } from "@/ui/feedback/Alert";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: Alert,
  args: {
    children: "Vous semblez hors ligne. Vérifiez votre connexion internet, puis réessayez.",
  },
});

/** Load failure box: text announced as an alert, « Réessayer » next to it. */
export const LoadFailure = meta.story({
  args: { live: "alert", action: <Button variant="primary">Réessayer</Button> },
});

/** Same box while retrying. */
export const LoadFailureRetrying = meta.story({
  args: {
    live: "alert",
    action: (
      <Button variant="primary" busy busyLabel="Nouvelle tentative…">
        Réessayer
      </Button>
    ),
  },
});

export const WarningBox = meta.story({
  args: {
    tone: "warning",
    children: (
      <>
        <b>Données locales.</b> Les places affichées seront mises à jour dans un instant.
      </>
    ),
  },
});

/** Cut-off of the R2 orders in a card. */
export const WarningNote = meta.story({
  render: () => (
    <Note tone="warning">
      Commandes en ligne clôturées à 10h. Venez au restaurant Aristide à partir de 12h pour
      commander sur place.
    </Note>
  ),
  globals: { accent: "r2" },
});

/** Configuration banner: « ⚠ » drawn as an icon. */
export const Banner = meta.story({
  render: () => (
    <ConfigBanner>
      Configuration manquante : l'adresse du service de réservation n'est pas renseignée ou n'est
      pas valide. Prévenez l'établissement.
    </ConfigBanner>
  ),
});

/** Something done, and what comes next: an email sent. */
export const SuccessBox = meta.story({
  args: {
    tone: "success",
    live: "status",
    children: (
      <>
        <b>Vérifiez votre boîte de réception.</b> Un e-mail vient d'être envoyé à
        lea.martin@example.org.
      </>
    ),
  },
});
