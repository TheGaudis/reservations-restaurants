import { ConvexError } from "convex/values";
import { expect, it } from "vitest";

import {
  openDayRefusal,
  openDayRefusalField,
  openDayRefusalMessage,
} from "@/features/staff/open-day-errors";
import { intl } from "@/intl/intl";

it.each([
  ["restaurantNotFound", "Ce restaurant n'existe plus. Revenez au tableau de bord.", null],
  ["modeNotAllowed", "Ce restaurant ne propose pas de menu servi sur place.", null],
  ["serviceNotFound", "Ce service n'existe plus. Revenez au tableau de bord.", null],
  ["serviceCancelled", "Ce service est annulé : il ne peut plus être modifié.", null],
  [
    "notAMenuService",
    "Ce service propose des plats à emporter, pas un menu servi sur place.",
    null,
  ],
  ["invalidDate", "Cette date n'existe pas. Choisissez un jour dans le calendrier.", "date"],
  ["pastDate", "Choisissez la date d'aujourd'hui ou une date ultérieure.", "date"],
  ["alreadyOpen", "Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour.", "date"],
  ["menuRequired", "Indiquez le menu du jour.", "menu"],
  ["textTooLong", "Le menu, le thème ou la note est trop long. Raccourcissez le texte.", null],
  ["invalidCapacity", "Indiquez un nombre de couverts entre 1 et 500.", "capacity"],
  [
    "invalidCutoff",
    "Cette fin des réservations n'est pas acceptée. Choisissez le jour du service ou l'un des 60 jours qui le précèdent.",
    "cutoffDate",
  ],
  ["unauthenticated", "Vous n'êtes plus connecté. Reconnectez-vous, puis recommencez.", null],
  ["forbidden", "Votre compte n'a plus le droit d'ouvrir un jour.", null],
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
  ["an error without a code", new ConvexError("refused")],
  ["a thrown string", "refused"],
])("%s is unexpected", (_, error) => {
  const refusal = openDayRefusal(error);
  expect(refusal).toBe("unexpected");
  expect(openDayRefusalMessage(intl, refusal)).toBe(
    "Le jour n'a pas pu être ouvert. Vérifiez votre connexion, puis réessayez.",
  );
  expect(openDayRefusalField(refusal)).toBeNull();
});
