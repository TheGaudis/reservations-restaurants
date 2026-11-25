import { ConvexError } from "convex/values";
import { expect, it } from "vitest";

import { bookingErrorField, bookingErrorMessage } from "@/features/booking/booking-errors";
import { intl } from "@/intl/intl";

const UNEXPECTED = "La demande n'a pas abouti. Vérifiez votre connexion, puis réessayez.";

// The table of sentences is exhaustive by type: the codes with a value, a field or a fallback, and a few others.
it.each([
  [{ code: "full", remaining: 2 }, "Il ne reste que 2 couverts ce jour-là.", "guests"],
  [{ code: "full", remaining: 1 }, "Il ne reste que 1 couvert ce jour-là.", "guests"],
  [{ code: "full", remaining: 0 }, "Il ne reste plus de couvert ce jour-là.", "guests"],
  [{ code: "full" }, "Il ne reste plus de couvert ce jour-là.", "guests"],
  [{ code: "invalidGuests" }, "Indiquez au moins une personne.", "guests"],
  [{ code: "observationTooLong" }, "L'observation est trop longue.", "observation"],

  [
    { code: "tooLate" },
    "Les réservations en ligne sont closes pour ce jour. Adressez-vous à l'équipe du restaurant.",
    null,
  ],

  [{ code: "unauthenticated" }, "Votre session a expiré. Reconnectez-vous, puis réessayez.", null],
  [{ code: "somethingNew" }, UNEXPECTED, null],
  ["not an object", UNEXPECTED, null],
])("a refusal %j: « %s », about %s", (data, message, field) => {
  const error = new ConvexError(data);
  expect(bookingErrorMessage(intl, error)).toBe(message);
  expect(bookingErrorField(error)).toBe(field);
});

it.each([[new Error("network")], [null]])("anything else (%s) is unexpected", (error) => {
  expect(bookingErrorMessage(intl, error)).toBe(UNEXPECTED);
  expect(bookingErrorField(error)).toBeNull();
});
