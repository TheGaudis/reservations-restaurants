import { ConvexError } from "convex/values";
import { expect, it } from "vitest";

import { orderRefusal } from "@/features/booking/order-errors";
import { intl } from "@/intl/intl";

const UNEXPECTED = "La demande n'a pas abouti. Vérifiez votre connexion, puis réessayez.";
const names: Record<string, string> = { lasagne: "Lasagnes" };
const itemName = (itemId: string) => names[itemId];

it.each([
  [
    { code: "soldOut", itemId: "lasagne", left: 2 },
    "Lasagnes : il n'en reste que 2 portions.",
    "lasagne",
    null,
  ],
  [
    { code: "soldOut", itemId: "lasagne", left: 1 },
    "Lasagnes : il n'en reste qu'une portion.",
    "lasagne",
    null,
  ],
  [
    { code: "soldOut", itemId: "lasagne", left: 0 },
    "Lasagnes : il n'en reste plus.",
    "lasagne",
    null,
  ],
  [
    { code: "soldOut", itemId: "removed", left: 0 },
    "Un plat n'a plus assez de portions. Ajustez la commande.",
    null,
    null,
  ],
  [{ code: "invalidLines" }, "Choisissez au moins un plat.", null, null],
  [
    { code: "invalidSelections" },
    "Les options d'un plat ont changé entre-temps. Vérifiez vos choix.",
    null,
    null,
  ],
  [
    { code: "tooLate" },
    "Les commandes en ligne sont closes pour ce jour. Adressez-vous à l'équipe du restaurant.",
    null,
    null,
  ],
  [{ code: "observationTooLong" }, "La remarque est trop longue.", null, "observation"],
  [
    { code: "unauthenticated" },
    "Votre session a expiré. Reconnectez-vous, puis réessayez.",
    null,
    null,
  ],
  [{ code: "somethingNew" }, UNEXPECTED, null, null],
])("a refusal %j: « %s »", (data, message, itemId, field) => {
  expect(orderRefusal(intl, new ConvexError(data), itemName)).toEqual({ message, itemId, field });
});

it("reads anything else as unexpected", () => {
  expect(orderRefusal(intl, new Error("network"), itemName).message).toBe(UNEXPECTED);
});
