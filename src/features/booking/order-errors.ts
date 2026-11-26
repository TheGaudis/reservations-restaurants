import type { OrderError } from "@convex/orders";
import { defineMessage, type IntlShape, type MessageDescriptor } from "react-intl";

import { bookingErrorMessage } from "@/features/booking/booking-errors";
import { refusalData } from "@/refusal";

type Code = Exclude<OrderError["code"], "soldOut" | "full">;

const soldOut = defineMessage<{ item: string; left: number }>({
  id: "order.error.soldOut",
  defaultMessage:
    "{left, plural, =0 {{item} : il n'en reste plus.} one {{item} : il n'en reste qu'une portion.} other {{item} : il n'en reste que # portions.}}",
  description:
    "commande refusée : un plat n'a plus assez de portions ; {item} : son nom, {left} : les portions qui restent",
});
const soldOutUnknown = defineMessage({
  id: "order.error.soldOut.unknown",
  defaultMessage: "Un plat n'a plus assez de portions. Ajustez la commande.",
  description: "commande refusée : un plat qui n'est plus affiché n'a plus assez de portions",
});

const invalidLines = defineMessage({
  id: "order.error.invalidLines",
  defaultMessage: "Choisissez au moins un plat.",
  description: "commande refusée : aucune ligne, ou une quantité qui n'est pas valable",
});

// A code added to `OrderError` fails the type check until it has its sentence here.
const MESSAGES: Record<Code, MessageDescriptor> = {
  serviceNotFound: defineMessage({
    id: "order.error.serviceNotFound",
    defaultMessage: "Ce jour n'existe plus.",
    description: "commande refusée : le jour de plats à emporter a disparu",
  }),
  bookingNotFound: defineMessage({
    id: "order.error.bookingNotFound",
    defaultMessage: "Cette commande n'existe plus : elle a peut-être déjà été annulée.",
    description: "modification ou annulation refusée : le compte n'a plus de commande ce jour-là",
  }),
  serviceCancelled: defineMessage({
    id: "order.error.serviceCancelled",
    defaultMessage: "Ce jour vient d'être annulé.",
    description: "commande refusée : le jour a été annulé par l'équipe",
  }),
  wrongMode: defineMessage({
    id: "order.error.wrongMode",
    defaultMessage: "Ce jour ne se commande pas de cette façon. Rechargez la page.",
    description: "commande refusée : le jour est en menu sur place et non en plats à emporter",
  }),
  tooLate: defineMessage({
    id: "order.error.tooLate",
    defaultMessage:
      "Les commandes en ligne sont closes pour ce jour. Adressez-vous à l'équipe du restaurant.",
    description: "commande, modification ou annulation refusée : l'heure limite est passée",
  }),
  alreadyBooked: defineMessage({
    id: "order.error.alreadyBooked",
    defaultMessage: "Vous avez déjà une commande pour ce jour : modifiez-la.",
    description: "commande refusée : le compte a déjà une commande active ce jour-là",
  }),
  profileIncomplete: defineMessage({
    id: "order.error.profileIncomplete",
    defaultMessage: "Indiquez vos nom et prénom dans votre compte avant de commander.",
    description: "commande refusée : le profil du compte n'a pas de nom",
  }),
  invalidGuests: invalidLines,
  invalidLines,
  observationTooLong: defineMessage({
    id: "order.error.observationTooLong",
    defaultMessage: "La remarque est trop longue.",
    description: "commande refusée : remarque au-delà de la longueur acceptée",
  }),
  unknownItem: defineMessage({
    id: "order.error.unknownItem",
    defaultMessage: "Un plat a été retiré de la carte entre-temps. Rechargez la page.",
    description: "commande refusée : un plat de la commande n'existe plus",
  }),
  invalidSelections: defineMessage({
    id: "order.error.invalidSelections",
    defaultMessage: "Les options d'un plat ont changé entre-temps. Vérifiez vos choix.",
    description: "commande refusée : les choix d'une option ne correspondent plus au plat",
  }),
};

function isCode(code: unknown): code is Code {
  return typeof code === "string" && Object.hasOwn(MESSAGES, code);
}

/** What the backend refused an order for: a sentence, and the item it is about when it is one. */
export interface OrderRefusal {
  message: string;
  /** The item that has too few portions left, for its lines to show the message. */
  itemId: string | null;
  field: "observation" | null;
}

/** The sentence to show for whatever an order mutation threw; `itemName` names an item from its id. */
export function orderRefusal(
  intl: IntlShape,
  error: unknown,
  itemName: (itemId: string) => string | undefined,
): OrderRefusal {
  const data = refusalData(error);
  const code = data === null ? null : data["code"];
  if (data !== null && code === "soldOut") {
    const itemId = typeof data["itemId"] === "string" ? data["itemId"] : "";
    const left = typeof data["left"] === "number" ? data["left"] : 0;
    const item = itemName(itemId);
    return {
      message:
        item === undefined
          ? intl.formatMessage(soldOutUnknown)
          : intl.formatMessage(soldOut, { item, left }),
      itemId: item === undefined ? null : itemId,
      field: null,
    };
  }
  if (isCode(code)) {
    return {
      message: intl.formatMessage(MESSAGES[code]),
      itemId: null,
      field: code === "observationTooLong" ? "observation" : null,
    };
  }
  // A session that expired, the network, a bug: the sentences of any booking.
  return { message: bookingErrorMessage(intl, error), itemId: null, field: null };
}
