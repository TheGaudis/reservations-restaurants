import type { AccessError } from "@convex/access";
import type { ItemError } from "@convex/items";
import { ConvexError } from "convex/values";
import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

import type { ItemField } from "@/features/staff/item-rules";

/** Why an item was not added, changed, moved, removed or copied: a code of the server, or `unexpected`. */
export type ItemRefusal = ItemError["code"] | AccessError["code"] | "unexpected";

const serviceNotFound = defineMessage({
  id: "staff.item.error.serviceNotFound",
  defaultMessage: "Ce jour n'existe plus.",
  description: "plat refusé : le jour de plats à emporter a disparu",
});
const serviceCancelled = defineMessage({
  id: "staff.item.error.serviceCancelled",
  defaultMessage: "Ce jour est annulé : ses plats ne changent plus.",
  description: "plat refusé : le jour a été annulé",
});
const wrongMode = defineMessage({
  id: "staff.item.error.wrongMode",
  defaultMessage: "Ce jour sert un menu sur place, pas des plats à emporter.",
  description: "plat refusé : le jour n'est pas un jour de plats à emporter",
});
const itemNotFound = defineMessage({
  id: "staff.item.error.itemNotFound",
  defaultMessage: "Ce plat n'existe plus : il a peut-être été retiré.",
  description: "plat refusé : le plat a disparu",
});
const nameRequired = defineMessage({
  id: "staff.item.error.nameRequired",
  defaultMessage: "Indiquez le nom du plat.",
  description: "plat refusé : nom vide",
});
const nameTooLong = defineMessage({
  id: "staff.item.error.nameTooLong",
  defaultMessage: "Ce nom est trop long.",
  description: "plat refusé : nom au-delà de la longueur acceptée",
});
const invalidPrice = defineMessage({
  id: "staff.item.error.invalidPrice",
  defaultMessage: "Indiquez un prix entre 0 et 1 000 €.",
  description: "plat refusé : prix hors limites",
});
const invalidStock = defineMessage({
  id: "staff.item.error.invalidStock",
  defaultMessage: "Indiquez une quantité entre 0 et 500.",
  description: "plat refusé : quantité hors limites",
});
const stockBelowOrdered = defineMessage({
  id: "staff.item.error.stockBelowOrdered",
  defaultMessage:
    "Des portions ont été commandées entre-temps : indiquez au moins le nombre de portions commandées.",
  description: "plat refusé : la quantité est passée sous les portions déjà commandées",
});
const invalidOptions = defineMessage({
  id: "staff.item.error.invalidOptions",
  defaultMessage:
    "Une option n'est pas acceptée : chaque option a un nom et au moins un choix nommé.",
  description: "plat refusé : une option sans nom, sans choix ou avec des limites incohérentes",
});
const itemOrdered = defineMessage({
  id: "staff.item.error.itemOrdered",
  defaultMessage:
    "Ce plat est dans des commandes en cours : il ne peut pas être retiré. Baissez sa quantité au nombre commandé pour arrêter les commandes.",
  description: "retrait d'un plat refusé : des commandes actives le contiennent",
});
const choiceOrdered = defineMessage({
  id: "staff.item.error.choiceOrdered",
  defaultMessage:
    "Un choix retiré figure dans des commandes en cours : gardez-le, vous pouvez le renommer.",
  description: "plat refusé : un choix d'option retiré est utilisé par des commandes actives",
});
const sourceNotFound = defineMessage({
  id: "staff.item.error.sourceNotFound",
  defaultMessage: "Ce jour précédent n'existe plus. Choisissez-en un autre.",
  description: "reprise des plats d'un jour précédent refusée : ce jour a disparu",
});
const sourceWrongMode = defineMessage({
  id: "staff.item.error.sourceWrongMode",
  defaultMessage: "Ce jour précédent servait un menu sur place : il n'a pas de plats à reprendre.",
  description:
    "reprise des plats d'un jour précédent refusée : ce jour n'était pas un jour de plats à emporter",
});
const sourceOtherRestaurant = defineMessage({
  id: "staff.item.error.sourceOtherRestaurant",
  defaultMessage: "Ce jour est celui d'un autre restaurant : choisissez un jour de ce restaurant.",
  description:
    "reprise des plats d'un jour précédent refusée : le jour choisi est d'un autre restaurant",
});
const sourceEmpty = defineMessage({
  id: "staff.item.error.sourceEmpty",
  defaultMessage: "Ce jour n'a plus de plats à reprendre. Choisissez-en un autre.",
  description: "reprise des plats d'un jour précédent refusée : le jour choisi n'a aucun plat",
});
const unauthenticated = defineMessage({
  id: "staff.item.error.unauthenticated",
  defaultMessage: "Vous n'êtes plus connecté. Reconnectez-vous, puis recommencez.",
  description: "plat refusé : la session a expiré",
});
const forbidden = defineMessage({
  id: "staff.item.error.forbidden",
  defaultMessage: "Votre compte n'a plus le droit de modifier les plats.",
  description: "plat refusé : le compte n'est plus de l'équipe",
});
const unexpected = defineMessage({
  id: "staff.item.error.unexpected",
  defaultMessage: "La demande n'a pas abouti. Vérifiez votre connexion, puis réessayez.",
  description: "plat : erreur inattendue ou serveur injoignable",
});

interface Refusal {
  message: MessageDescriptor;
  /** Field the sentence goes under; `null`: the alert of the form. */
  field: ItemField | null;
}

// A code added to the server fails to compile until it has its sentence here.
const REFUSALS: Record<ItemRefusal, Refusal> = {
  serviceNotFound: { message: serviceNotFound, field: null },
  serviceCancelled: { message: serviceCancelled, field: null },
  wrongMode: { message: wrongMode, field: null },
  itemNotFound: { message: itemNotFound, field: null },
  nameRequired: { message: nameRequired, field: "name" },
  nameTooLong: { message: nameTooLong, field: "name" },
  invalidPrice: { message: invalidPrice, field: "price" },
  invalidStock: { message: invalidStock, field: "stock" },
  stockBelowOrdered: { message: stockBelowOrdered, field: "stock" },
  invalidOptions: { message: invalidOptions, field: null },
  itemOrdered: { message: itemOrdered, field: null },
  choiceOrdered: { message: choiceOrdered, field: null },
  sourceNotFound: { message: sourceNotFound, field: null },
  sourceWrongMode: { message: sourceWrongMode, field: null },
  sourceOtherRestaurant: { message: sourceOtherRestaurant, field: null },
  sourceEmpty: { message: sourceEmpty, field: null },
  unauthenticated: { message: unauthenticated, field: null },
  forbidden: { message: forbidden, field: null },
  unexpected: { message: unexpected, field: null },
};

function isRefusal(code: unknown): code is ItemRefusal {
  return typeof code === "string" && Object.hasOwn(REFUSALS, code);
}

/** The refusal behind what an item mutation threw. */
export function itemRefusal(error: unknown): ItemRefusal {
  if (!(error instanceof ConvexError)) return "unexpected";
  const data: unknown = error.data;
  if (typeof data !== "object" || data === null || !("code" in data)) return "unexpected";
  return isRefusal(data.code) ? data.code : "unexpected";
}

export function itemRefusalField(refusal: ItemRefusal): ItemField | null {
  return REFUSALS[refusal].field;
}

/** The sentence to show for what an item mutation threw. */
export function itemRefusalMessage(intl: IntlShape, error: unknown): string {
  return intl.formatMessage(REFUSALS[itemRefusal(error)].message);
}

/** The sentence to show for a refusal. */
export function itemRefusalText(intl: IntlShape, refusal: ItemRefusal): string {
  return intl.formatMessage(REFUSALS[refusal].message);
}
