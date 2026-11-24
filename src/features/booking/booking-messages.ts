import { defineMessage } from "react-intl";

// The three kinds of people of a `menu` booking, as the counters of the form and the lines of a booking name them.

export const studentsLabel = defineMessage({
  id: "booking.guests.students",
  defaultMessage: "Élèves",
  description:
    "personnes d'une réservation au tarif élève : compteur du formulaire, ligne d'une réservation",
});

export const staffLabel = defineMessage({
  id: "booking.guests.staff",
  defaultMessage: "Personnels",
  description:
    "personnes d'une réservation au tarif personnel : compteur du formulaire, ligne d'une réservation",
});

export const externalsLabel = defineMessage({
  id: "booking.guests.externals",
  defaultMessage: "Extérieurs",
  description:
    "personnes d'une réservation au tarif extérieur : compteur du formulaire, ligne d'une réservation",
});

export const backToService = defineMessage({
  id: "booking.back",
  defaultMessage: "Revenir au service",
  description: "lien de la page de réservation vers la page du service",
});
