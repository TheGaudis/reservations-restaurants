import { ConvexError } from "convex/values";
import { expect, it } from "vitest";

import {
  openDayRefusal,
  openDayRefusalField,
  openDayRefusalMessage,
} from "@/features/staff/open-day-errors";
import { intl } from "@/intl/intl";

// The table of sentences is exhaustive by type: a few codes here, and those whose sentence names a limit.
it.each([
  ["restaurantNotFound", "Ce restaurant n'existe plus. Choisissez-en un autre.", "restaurant"],
  ["alreadyOpen", "Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour.", "date"],
  ["invalidCapacity", "Indiquez un nombre de couverts entre 1 et 500.", "capacity"],
  [
    "invalidCutoff",
    "Cette fin des réservations n'est pas acceptée. Choisissez le jour du service ou l'un des 60 jours qui le précèdent.",
    "cutoffDate",
  ],
  ["unauthenticated", "Vous n'êtes plus connecté. Reconnectez-vous, puis recommencez.", null],
])("code %s: « %s », field %s", (code, message, field) => {
  const refusal = openDayRefusal(new ConvexError({ code }));
  expect(refusal).toBe(code);
  expect(openDayRefusalMessage(intl, refusal)).toBe(message);
  expect(openDayRefusalField(refusal)).toBe(field);
});

it.each([
  ["a network failure", new Error("network")],
  ["a code the app does not know", new ConvexError({ code: "somethingNew" })],
  ["a code named like an object method", new ConvexError({ code: "toString" })],
])("%s is unexpected", (_, error) => {
  const refusal = openDayRefusal(error);
  expect(refusal).toBe("unexpected");
  expect(openDayRefusalMessage(intl, refusal)).toBe(
    "Le jour n'a pas pu être ouvert. Vérifiez votre connexion, puis réessayez.",
  );
  expect(openDayRefusalField(refusal)).toBeNull();
});
