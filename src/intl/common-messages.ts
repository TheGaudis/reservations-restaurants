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
