import { ConvexError } from "convex/values";
import { expect, it } from "vitest";

import { bookingErrorField, bookingErrorMessage } from "@/features/booking/booking-errors";
import { intl } from "@/intl/intl";

const UNEXPECTED = "La demande n'a pas abouti. Vérifiez votre connexion, puis réessayez.";

it.each([
  [{ code: "full", remaining: 2 }, "Il ne reste que 2 couverts ce jour-là.", "guests"],
  [{ code: "full", remaining: 1 }, "Il ne reste que 1 couvert ce jour-là.", "guests"],
  [{ code: "full", remaining: 0 }, "Il ne reste plus de couvert ce jour-là.", "guests"],
  [{ code: "full" }, "Il ne reste plus de couvert ce jour-là.", "guests"],
  [{ code: "invalidGuests" }, "Indiquez au moins une personne.", "guests"],
  [{ code: "observationTooLong" }, "L'observation est trop longue.", "observation"],
  [{ code: "serviceNotFound" }, "Ce service n'existe plus.", null],
  [
    { code: "bookingNotFound" },
    "Cette réservation n'existe plus : elle a peut-être déjà été annulée.",
    null,
  ],
  [{ code: "serviceCancelled" }, "Ce service vient d'être annulé.", null],
  [{ code: "notAMenuService" }, "Ce service ne se réserve pas par nombre de couverts.", null],
  [
    { code: "tooLate" },
    "Les réservations en ligne sont closes pour ce jour. Adressez-vous à l'équipe du restaurant.",
    null,
  ],
  [
    { code: "alreadyBooked" },
    "Vous avez déjà une réservation pour ce service : modifiez-la.",
    null,
  ],
  [
    { code: "profileIncomplete" },
    "Indiquez vos nom et prénom dans votre compte avant de réserver.",
    null,
  ],
  [{ code: "nameRequired" }, "Indiquez le nom de la personne.", null],
  [{ code: "identityTooLong" }, "Le nom, la classe ou le contact est trop long.", null],
  [{ code: "accountNotFound" }, "Ce compte n'existe plus.", null],
  [{ code: "unauthenticated" }, "Votre session a expiré. Reconnectez-vous, puis réessayez.", null],
  [{ code: "somethingNew" }, UNEXPECTED, null],
  ["not an object", UNEXPECTED, null],
])("a refusal %j: « %s », about %s", (data, message, field) => {
  const error = new ConvexError(data);
  expect(bookingErrorMessage(intl, error)).toBe(message);
  expect(bookingErrorField(error)).toBe(field);
});

it.each([[new Error("network")], [null], ["text"]])("anything else (%s) is unexpected", (error) => {
  expect(bookingErrorMessage(intl, error)).toBe(UNEXPECTED);
  expect(bookingErrorField(error)).toBeNull();
});
