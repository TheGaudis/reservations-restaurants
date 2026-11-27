import { ConvexError } from "convex/values";
import { describe, expect, it } from "vitest";

import {
  draftRefusal,
  draftRefusalMessage,
  editRefusalMessage,
  openDayRefusal,
  openDayRefusalField,
  openDayRefusalMessage,
} from "@/features/staff/open-day-errors";
import { intl } from "@/intl/intl";

// The table of sentences is exhaustive by type: a few codes here, and those whose sentence names a limit.
it.each([
  ["restaurantNotFound", "Ce restaurant n'existe plus. Choisissez-en un autre.", "restaurant"],
  ["noDate", "Choisissez au moins un jour.", "dates"],
  ["tooManyDates", "Choisissez 60 jours au plus à la fois.", "dates"],
  ["invalidCapacity", "Indiquez un nombre de couverts entre 1 et 500.", "capacity"],
  [
    "invalidCutoff",
    "Cette fin des réservations n'est pas acceptée. Choisissez le jour du service ou l'un des 60 jours qui le précèdent.",
    "cutoffDate",
  ],
  [
    "capacityBelowBooked",
    "Des couverts ont été réservés entre-temps : indiquez au moins le nombre de couverts réservés.",
    "capacity",
  ],
  [
    "invalidPrices",
    "Un des prix n'est pas accepté. Indiquez des prix entre 0 et 1\u202f000,00\u00a0€.",
    null,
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

it("says that a change, not an opening, failed", () => {
  expect(editRefusalMessage(intl, "unexpected")).toBe(
    "Les modifications n'ont pas pu être enregistrées. Vérifiez votre connexion, puis réessayez.",
  );
  expect(editRefusalMessage(intl, "pricesLocked")).toBe(
    "Des réservations ont été faites entre-temps : les prix ne peuvent plus changer. Remettez les prix affichés.",
  );
});

describe("draftRefusal", () => {
  it("names the dates the server refused", () => {
    const refusal = draftRefusal(
      new ConvexError({
        code: "datesRefused",
        dates: [
          { date: "2026-10-06", reason: "alreadyOpen" },
          { date: "2026-10-09", reason: "alreadyOpen" },
          { date: "2026-10-09", reason: "somethingNew" },
        ],
      }),
    );
    expect(refusal).toStrictEqual({
      code: "datesRefused",
      dates: [
        { date: "2026-10-06", reason: "alreadyOpen" },
        { date: "2026-10-09", reason: "alreadyOpen" },
      ],
    });
    expect(draftRefusalMessage(intl, refusal)).toBe(
      "Ce restaurant a déjà un service ces jours-là (mar. 6 oct. et ven. 9 oct.) : retirez-les.",
    );
  });

  it.each([
    ["without its dates", new ConvexError({ code: "datesRefused" }), "datesRefused"],
    ["of another code", new ConvexError({ code: "modeNotAllowed" }), "modeNotAllowed"],
  ])("falls back to the sentence of the code for a refusal %s", (_, error, code) => {
    const refusal = draftRefusal(error);
    expect(refusal).toStrictEqual({ code, dates: [] });
    expect(draftRefusalMessage(intl, refusal)).not.toBe("");
  });
});
