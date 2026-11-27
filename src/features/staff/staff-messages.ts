import { defineMessage, type IntlShape } from "react-intl";

import { dayState } from "@/features/staff/browse";
import type { StaffListDay } from "@/features/staff/staff-service-query";
import { formatLongDate } from "@/intl/dates";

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

const dayLinkLabel = defineMessage<{
  date: string;
  restaurant: string;
  status: string;
  booked: number;
  capacity: number;
  followed: string;
}>({
  id: "staff.day.link.label",
  defaultMessage:
    "{date}, {restaurant} : {status, select, draft {brouillon} cancelled {annulé} takeaway {plats à emporter} other {{booked, number} / {capacity, number} {booked, plural, one {réservé} other {réservés}}}}{followed, select, yes {, suivi par vous} other {}}",
  description:
    "nom accessible d'un lien vers la page d'un jour côté équipe, dans la bande des jours et le planning (« mardi 6 octobre 2026, Restaurant Pédagogique : 22 / 30 réservés, suivi par vous ») ; {status} : draft, cancelled, takeaway ou open ; {followed} : yes quand le compte suit le jour",
});

/** The accessible name of a link to the staff page of `day`: its date, its restaurant, how it stands. */
export function dayLinkName(intl: IntlShape, day: StaffListDay, restaurant: string): string {
  const { detail } = day;
  return intl.formatMessage(dayLinkLabel, {
    date: formatLongDate(day.date),
    restaurant,
    status: dayState(day),
    booked: detail.mode === "menu" ? detail.seatsBooked : 0,
    capacity: detail.mode === "menu" ? detail.capacity : 0,
    followed: day.following ? "yes" : "no",
  });
}
