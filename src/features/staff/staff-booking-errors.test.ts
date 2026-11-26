import { ConvexError } from "convex/values";
import { expect, it } from "vitest";

import { staffBookingRefusal } from "@/features/staff/staff-booking-errors";
import { intl } from "@/intl/intl";

// The codes of a person have their own sentences; the others are those of any booking.
it.each([
  [{ code: "nameRequired" }, "Indiquez le nom de la personne.", "name"],
  [{ code: "classTooLong" }, "Cette classe est trop longue.", "className"],
  [
    { code: "accountAlreadyBooked" },
    "Ce compte a déjà une réservation pour ce service : modifiez-la dans la liste du jour.",
    null,
  ],
  [{ code: "full", remaining: 2 }, "Il ne reste que 2 couverts ce jour-là.", "guests"],
  [{ code: "observationTooLong" }, "L'observation est trop longue.", "observation"],
  [{ code: "serviceCancelled" }, "Ce service vient d'être annulé.", null],
])("%o: « %s » under %s", (data, message, field) => {
  expect(staffBookingRefusal(intl, new ConvexError(data))).toStrictEqual({ message, field });
});

it("says the request failed for anything else", () => {
  expect(staffBookingRefusal(intl, new Error("offline"))).toStrictEqual({
    message: "La demande n'a pas abouti. Vérifiez votre connexion, puis réessayez.",
    field: null,
  });
});
