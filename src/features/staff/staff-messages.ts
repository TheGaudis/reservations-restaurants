import { defineMessage } from "react-intl";

/** Kicker of the pages under a day of the staff area: the restaurant and the day. */
export const dayKicker = defineMessage<{ restaurant: string; date: string }>({
  id: "staff.edit.kicker",
  defaultMessage: "{restaurant} · {date}",
  description:
    "surtitre des pages d'un jour côté équipe (modifier le service, ajouter une réservation) : restaurant et jour (« Restaurant Pédagogique · mardi 6 octobre 2026 »)",
});

export const noService = defineMessage({
  id: "staff.edit.none",
  defaultMessage: "Ce restaurant n'est pas ouvert ce jour-là.",
  description:
    "page d'un jour côté équipe (modifier, ajouter une réservation) : aucun service à cette date",
});

/** On a page of the staff area that `items` mode does not have yet. */
export const notForTakeaway = defineMessage({
  id: "staff.takeaway.notYet",
  defaultMessage: "Pas encore disponible pour un jour de plats à emporter.",
  description:
    "page d'un jour côté équipe (ajouter ou modifier une réservation, imprimer) ouverte sur un jour de plats à emporter, qu'elle ne gère pas encore",
});
