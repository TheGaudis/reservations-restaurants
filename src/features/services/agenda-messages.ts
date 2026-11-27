import { defineMessage } from "react-intl";

// Texts of the agenda of the home page, shared by its rows and its list.

export const todayText = defineMessage({
  id: "agenda.day.today",
  defaultMessage: "Aujourd'hui",
  description: "nom du jour d'aujourd'hui en tête d'une date de l'agenda, devant la date courte",
});

export const tomorrowText = defineMessage({
  id: "agenda.day.tomorrow",
  defaultMessage: "Demain",
  description: "nom du jour de demain en tête d'une date de l'agenda, devant la date courte",
});

export const thisWeekText = defineMessage({
  id: "agenda.week.this",
  defaultMessage: "Cette semaine",
  description: "séparateur de l'agenda avant les dates de la semaine en cours",
});

export const nextWeekText = defineMessage({
  id: "agenda.week.next",
  defaultMessage: "Semaine prochaine",
  description: "séparateur de l'agenda avant les dates de la semaine suivante",
});

export const weekOfText = defineMessage<{ monday: string }>({
  id: "agenda.week.of",
  defaultMessage: "Semaine du {monday}",
  description:
    "séparateur de l'agenda avant les dates d'une semaine plus lointaine ; {monday} : son lundi (« Semaine du 14 déc. »)",
});

export const onSiteText = defineMessage({
  id: "agenda.mode.onSite",
  defaultMessage: "Sur place",
  description: "un jour où l'on mange un menu sur place, à côté du nom du restaurant dans l'agenda",
});

export const takeawayText = defineMessage({
  id: "agenda.mode.takeaway",
  defaultMessage: "À emporter",
  description: "un jour de plats à emporter, à côté du nom du restaurant dans l'agenda",
});

export const fromPriceText = defineMessage<{ price: string }>({
  id: "agenda.price.from",
  defaultMessage: "dès {price}",
  description:
    "prix le plus bas d'un service, dans une ligne de l'agenda, pour un visiteur ou un jour de plats (« dès 4,95 € »)",
});

export const fewSeatsText = defineMessage<{ left: number }>({
  id: "agenda.seats.few",
  defaultMessage: "{left, plural, one {# place restante} other {# places restantes}}",
  description: "places restantes d'un service de l'agenda, dites seulement quand il en reste peu",
});

export const itemFewText = defineMessage<{ left: number }>({
  id: "agenda.item.few",
  defaultMessage: "({left, plural, one {# restant} other {# restants}})",
  description:
    "après le nom d'un plat dans une ligne de l'agenda, quand il en reste peu (« Lasagnes (2 restants) »)",
});

export const itemSoldOutText = defineMessage({
  id: "agenda.item.soldOut",
  defaultMessage: "(épuisé)",
  description:
    "après le nom d'un plat épuisé dans une ligne de l'agenda (« Bowl végétarien (épuisé) »)",
});

export const cutoffSameDayText = defineMessage<{ time: string }>({
  id: "agenda.cutoff.sameDay",
  defaultMessage: "Jusqu'à {time} le jour même",
  description:
    "heure limite pour réserver ou commander, le jour du service que la date au-dessus dit déjà (« Jusqu'à 10 h 00 le jour même »)",
});

export const cutoffDayBeforeText = defineMessage<{ time: string }>({
  id: "agenda.cutoff.dayBefore",
  defaultMessage: "Jusqu'à la veille à {time}",
  description:
    "heure limite pour réserver ou commander, la veille du service (« Jusqu'à la veille à 18 h 00 »)",
});

export const cutoffOtherText = defineMessage<{ cutoff: string }>({
  id: "agenda.cutoff.other",
  defaultMessage: "Jusqu'au {cutoff}",
  description:
    "heure limite pour réserver ou commander, un autre jour que la veille (« Jusqu'au lundi 30 novembre à 10 h 00 »)",
});

export const bookText = defineMessage({
  id: "agenda.offer.book",
  defaultMessage: "Réserver",
  description: "action dessinée au bout d'une ligne de l'agenda : réserver sa place sur ce service",
});

export const orderText = defineMessage({
  id: "agenda.offer.order",
  defaultMessage: "Commander",
  description: "action dessinée au bout d'une ligne de l'agenda : commander des plats ce jour-là",
});

export const bookedText = defineMessage<{ count: number }>({
  id: "agenda.offer.booked",
  defaultMessage: "Réservé · {count, plural, one {# place} other {# places}}",
  description:
    "au bout de la ligne d'un service de l'agenda où le compte a réservé, après une coche (« Réservé · 1 place »)",
});

export const orderedText = defineMessage<{ count: number }>({
  id: "agenda.offer.ordered",
  defaultMessage: "Commandé · {count, plural, one {# plat} other {# plats}}",
  description:
    "au bout de la ligne d'un jour de plats de l'agenda où le compte a commandé, après une coche (« Commandé · 3 plats »)",
});

export const closedText = defineMessage({
  id: "agenda.offer.closed",
  defaultMessage: "Réservations closes",
  description: "ligne discrète d'un service de l'agenda dont l'heure limite est passée",
});

export const ordersClosedText = defineMessage({
  id: "agenda.offer.ordersClosed",
  defaultMessage: "Commandes closes",
  description: "ligne discrète d'un jour de plats de l'agenda dont l'heure limite est passée",
});

export const fullText = defineMessage({
  id: "agenda.offer.full",
  defaultMessage: "Complet",
  description: "ligne discrète d'un service de l'agenda sans place libre",
});

export const soldOutText = defineMessage({
  id: "agenda.offer.soldOut",
  defaultMessage: "Épuisé",
  description: "ligne discrète d'un jour de plats de l'agenda dont tous les plats sont épuisés",
});

export const soonText = defineMessage({
  id: "agenda.offer.soon",
  defaultMessage: "Plats bientôt annoncés",
  description:
    "ligne discrète d'un jour de plats de l'agenda dont les plats ne sont pas encore annoncés",
});

export const rowLabel = defineMessage<{
  date: string;
  restaurant: string;
  mode: string;
  offer: string;
  count: number;
}>({
  id: "agenda.row.label",
  defaultMessage:
    "{date}, {restaurant}, {mode, select, menu {sur place} other {à emporter}} : {offer, select, book {réserver} order {commander} booked {réservé, {count, plural, one {# place} other {# places}}} ordered {commandé, {count, plural, one {# plat} other {# plats}}} closed {{mode, select, menu {réservations closes} other {commandes closes}}} full {complet} soldOut {épuisé} other {plats bientôt annoncés}}",
  description:
    "nom accessible d'une ligne de l'agenda, toute la ligne étant un lien vers la page du service : date, restaurant, sur place ou à emporter, puis l'action ou l'état (« jeudi 3 décembre, Restaurant Pédagogique, sur place : réserver »)",
});

export const monthSummaryText = defineMessage<{
  count: number;
  single: string;
  first: number;
  last: string;
}>({
  id: "agenda.month.summary",
  defaultMessage:
    "{count, plural, one {# service} other {# services}}, {single, select, yes {le {last}} other {du {first, selectordinal, one {#er} other {#}} au {last}}}",
  description:
    "résumé d'un mois replié de l'agenda, après son nom : services et dates (« 11 services, du 5 au 19 déc. », « 1 service, le 7 janv. »)",
});

export const showMonthText = defineMessage({
  id: "agenda.month.show",
  defaultMessage: "Afficher",
  description:
    "au bout de la ligne d'un mois replié de l'agenda, toute la ligne étant le lien qui le déplie",
});

export const hideMonthText = defineMessage({
  id: "agenda.month.hide",
  defaultMessage: "Replier",
  description:
    "au bout de la ligne d'un mois déplié de l'agenda, toute la ligne étant le lien qui le replie",
});
