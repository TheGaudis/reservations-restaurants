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

/** On a page of a day that takes bookings, printed lists or a cancellation: a draft has none of them. */
export const draftDay = defineMessage({
  id: "staff.draft.notYet",
  defaultMessage: "Ce jour est encore un brouillon : publiez-le d'abord, depuis sa page.",
  description:
    "pages d'un jour côté équipe (ajouter une réservation, modifier une réservation, imprimer, annuler le service) ouvertes sur un brouillon",
});

export const removedAccountText = defineMessage({
  id: "staff.bookings.removedAccount",
  defaultMessage: "Compte supprimé",
  description:
    "liste des réservations côté équipe : à la place du nom, quand le compte n'existe plus",
});

export const editRowAction = defineMessage({
  id: "staff.bookings.edit",
  defaultMessage: "Modifier",
  description: "liste des réservations côté équipe : lien vers la modification d'une réservation",
});

export const cancelRowAction = defineMessage({
  id: "staff.bookings.cancel",
  defaultMessage: "Annuler",
  description:
    "liste des réservations côté équipe : bouton qui annule une réservation, à confirmer d'un second appui",
});
