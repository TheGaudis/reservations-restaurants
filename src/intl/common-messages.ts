import { defineMessage } from "react-intl";

// Texts shared by several files: texts used by one file stay in that file. Spaces and punctuation
// are deliberate. A message with values names their types in the type argument of `defineMessage`:
// react-intl types `formatMessage` from it.

export const cancelAction = defineMessage({
  id: "common.action.cancel",
  defaultMessage: "Annuler",
  description: "bouton de fermeture d'un formulaire",
});

export const retryAction = defineMessage({
  id: "common.action.retry",
  defaultMessage: "Réessayer",
  description: "bouton qui relance un chargement en échec",
});

/** The way back to the page of a day, on both sides: « mar. 6 oct. · Aristide » after a chevron. */
export const backToDayText = defineMessage<{ date: string; restaurant: string }>({
  id: "common.back.day",
  defaultMessage: "{date} · {restaurant}",
  description:
    "lien en haut d'une page sous un jour (commander, modifier, annuler, ajouter, imprimer…), précédé d'une flèche : revient à la page du jour (« mar. 6 oct. · Aristide »)",
});

export const backToDayLabel = defineMessage<{ date: string; restaurant: string }>({
  id: "common.back.day.label",
  defaultMessage: "Retour au {date}, {restaurant}",
  description:
    "nom accessible du lien qui revient à la page d'un jour (« Retour au mardi 6 octobre 2026, Aristide »)",
});
