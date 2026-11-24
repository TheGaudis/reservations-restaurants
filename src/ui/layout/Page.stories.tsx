import { Alert } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

import preview from "../../../.storybook/preview";

const meta = preview.meta({
  component: Page,
  args: { title: "Connexion requise" },
});

/** A message page: the three colours of the school on the edge of the panel. */
export const Message = meta.story({
  args: { children: <Alert tone="warning">Connectez-vous pour accéder à cette page.</Alert> },
});

/** The column of a restaurant: its accent, its name, what it serves. */
export const Restaurant = meta.story({
  args: {
    accent: "r1",
    title: "Restaurant Pédagogique",
    description: "Un menu servi à table, réservé par nombre de couverts.",
  },
});

/** A date as a title comes lowercase from Intl. */
export const WithKicker = meta.story({
  args: { accent: "r2", kicker: "Aristide", title: "mardi 6 octobre 2026" },
});
