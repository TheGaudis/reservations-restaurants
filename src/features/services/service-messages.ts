import { defineMessage } from "react-intl";

// Texts of a service shared by its card in the agenda and its page.

export const cutoffText = defineMessage<{ cutoff: string }>({
  id: "agenda.card.cutoff",
  defaultMessage: "Réservation jusqu'au {cutoff}",
  description: "échéance d'un service ; {cutoff} : jour et heure (« jeudi 26 novembre à 10 h 00 »)",
});

export const themeText = defineMessage<{ theme: string }>({
  id: "agenda.card.theme",
  defaultMessage: "Thème : {theme}",
  description: "ligne d'un service qui a un thème (« Thème : Automne »)",
});
