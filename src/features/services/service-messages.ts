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

export const orderCutoffText = defineMessage<{ cutoff: string }>({
  id: "items.cutoff",
  defaultMessage: "Commande jusqu'au {cutoff}",
  description:
    "échéance d'un jour de plats à emporter ; {cutoff} : jour et heure (« jeudi 26 novembre à 10 h 00 »)",
});

export const noItemsText = defineMessage({
  id: "items.none",
  defaultMessage: "Les plats de ce jour ne sont pas encore annoncés.",
  description: "jour de plats à emporter ouvert sans aucun plat pour le moment",
});

export const itemLeftText = defineMessage<{ left: number }>({
  id: "items.left",
  defaultMessage: "{left, plural, =0 {Épuisé} one {# restant} other {# restants}}",
  description:
    "portions encore disponibles d'un plat à emporter ; « Épuisé » quand il n'en reste pas",
});

export const bookingsClosedText = defineMessage<{ cutoff: string }>({
  id: "service.closedSince",
  defaultMessage: "Les réservations en ligne sont closes depuis le {cutoff}.",
  description:
    "service dont l'heure limite de réservation est passée ; {cutoff} : jour et heure (« jeudi 26 novembre à 10 h 00 »)",
});

export const ordersClosedText = defineMessage<{ cutoff: string }>({
  id: "items.closedSince",
  defaultMessage: "Les commandes en ligne sont closes depuis le {cutoff}.",
  description:
    "jour de plats à emporter dont l'heure limite de commande est passée ; {cutoff} : jour et heure",
});
