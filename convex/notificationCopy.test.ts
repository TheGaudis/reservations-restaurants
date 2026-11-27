import { describe, expect, it } from "vitest";

import {
  bookingAddedByStaff,
  bookingCancelledByStaff,
  bookingChangedByStaff,
  bookingConfirmed,
  reminder,
  serviceCancelled,
  type NoticeBooking,
  type NoticeService,
} from "./notificationCopy.ts";

// Thursday 3 December 2026, closing at 10:00 in Paris that day.
const SERVICE: NoticeService = {
  restaurantName: "Aristide",
  date: "2026-12-03",
  closesAt: Date.parse("2026-12-03T09:00:00.000Z"),
  url: "https://site.example/reservations/aristide/2026-12-03",
};
const BEFORE = Date.parse("2026-12-01T09:00:00.000Z");
const AFTER = Date.parse("2026-12-03T09:30:00.000Z");

const MENU: NoticeBooking = {
  mode: "menu",
  guests: { students: 1, staff: 0, externals: 2 },
  seats: 3,
  total: 2475,
};
const ORDER: NoticeBooking = {
  mode: "items",
  lines: [
    { name: "Lasagnes", quantity: 2, choices: ["Frites"] },
    { name: null, quantity: 1, choices: [] },
  ],
  total: 1450,
};

describe.each([
  ["menu", MENU, "réservation", "Réservation", "Vous avez réservé pour demain."],
  ["items", ORDER, "commande", "Commande", "Vous avez commandé pour demain."],
])("a booking of a %s day", (_mode, booking, noun, Noun, reminded) => {
  it.each([
    [
      "confirmed",
      bookingConfirmed(SERVICE, booking, BEFORE),
      `${Noun} confirmée`,
      `Votre ${noun} est enregistrée.`,
    ],
    [
      "added by staff",
      bookingAddedByStaff(SERVICE, booking, BEFORE),
      `${Noun} confirmée`,
      `L'équipe du restaurant a enregistré une ${noun} à votre nom.`,
    ],
    [
      "changed by staff",
      bookingChangedByStaff(SERVICE, booking, BEFORE),
      `${Noun} modifiée`,
      `L'équipe du restaurant a modifié votre ${noun}. La voici :`,
    ],
    ["reminded", reminder(SERVICE, booking, BEFORE), "Rappel pour demain", reminded],
    [
      "cancelled by staff",
      bookingCancelledByStaff(SERVICE, booking.mode),
      `${Noun} annulée`,
      `L'équipe du restaurant a annulé votre ${noun} du jeudi 3 décembre 2026 (Aristide).`,
    ],
    [
      "cancelled with its service",
      serviceCancelled(SERVICE, booking.mode),
      "Service annulé",
      `est annulé, et votre ${noun} avec lui.`,
    ],
  ])("%s: « %s »", (_notice, email, prefix, sentence) => {
    expect(email.subject).toBe(`${prefix} : Aristide, jeudi 3 décembre`);
    expect(email.text).toContain(sentence);
    expect(email.text).not.toMatch(noun === "commande" ? /réserv/u : /command/u);
  });

  it("says until when it can be changed, then that it no longer can", () => {
    expect(bookingConfirmed(SERVICE, booking, AFTER).text).toContain(
      `Les ${noun}s en ligne de ce service sont closes.`,
    );
  });
});

it("states the seats of a menu day and the lines of an order", () => {
  expect(bookingConfirmed(SERVICE, MENU, BEFORE).text).toContain(
    "3 couverts (1 élève, 2 extérieurs)\nÀ régler sur place : 24,75 €",
  );
  expect(bookingConfirmed(SERVICE, ORDER, BEFORE).text).toContain(
    "2 × Lasagnes (Frites)\n1 × Plat retiré\nÀ régler sur place : 14,50 €",
  );
});
