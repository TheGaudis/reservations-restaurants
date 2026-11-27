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
  note: "",
  url: "https://site.example/reservations/aristide/2026-12-03",
};
const PICK_UP = { ...SERVICE, note: "Retrait au comptoir à partir de 11 h 45" };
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

const SIGNATURE = "Les restaurants pédagogiques du lycée Aristide Briand";
const text = (...paragraphs: string[]) => ["Bonjour,", ...paragraphs, SIGNATURE].join("\n\n");

const MENU_LINES =
  "Aristide\njeudi 3 décembre\n3 couverts (1 élève, 2 extérieurs)\nÀ régler sur place : 24,75 €";
const ORDER_LINES =
  "Aristide\njeudi 3 décembre\nRetrait au comptoir à partir de 11 h 45\n2 × Lasagnes (Frites)\n1 × Plat retiré\nÀ régler sur place : 14,50 €";
const LINK = SERVICE.url;

describe.each([
  {
    mode: "menu",
    service: SERVICE,
    booking: MENU,
    noun: "réservation",
    Noun: "Réservation",
    lines: MENU_LINES,
    reminded: "Vous avez réservé pour demain.",
  },
  {
    mode: "items",
    service: PICK_UP,
    booking: ORDER,
    noun: "commande",
    Noun: "Commande",
    lines: ORDER_LINES,
    reminded: "Vous avez commandé des plats à emporter pour demain.",
  },
])(
  "the emails about a booking of a $mode day",
  ({ service, booking, noun, Noun, lines, reminded }) => {
    const change = `Vous pouvez modifier ou annuler votre ${noun} jusqu'au jeudi 3 décembre à 10 h 00, sur le site (connectez-vous pour la voir) :\n${LINK}`;

    it.each([
      [
        "confirmed",
        bookingConfirmed(service, booking, BEFORE),
        `${Noun} confirmée : Aristide, jeudi 3 décembre`,
        text(`Votre ${noun} est enregistrée.`, lines, change),
      ],
      [
        "added by staff",
        bookingAddedByStaff(service, booking, BEFORE),
        `${Noun} confirmée : Aristide, jeudi 3 décembre`,
        text(`L'équipe du restaurant a enregistré une ${noun} à votre nom.`, lines, change),
      ],
      [
        "changed by staff after the cutoff",
        bookingChangedByStaff(service, booking, AFTER),
        `${Noun} modifiée : Aristide, jeudi 3 décembre`,
        text(
          `L'équipe du restaurant a modifié votre ${noun}. La voici :`,
          lines,
          `Les ${noun}s en ligne sont closes pour ce jour. Pour tout changement, adressez-vous à l'équipe du restaurant.`,
          `Votre ${noun} sur le site (connectez-vous pour la voir) :\n${LINK}`,
        ),
      ],
      [
        "reminded",
        reminder(service, booking, BEFORE),
        "Rappel pour demain : Aristide, jeudi 3 décembre",
        text(reminded, lines, change),
      ],
      [
        "cancelled by staff",
        bookingCancelledByStaff(service, booking.mode),
        `${Noun} annulée : Aristide, jeudi 3 décembre`,
        text(
          `L'équipe du restaurant a annulé votre ${noun} du jeudi 3 décembre (Aristide). Vous n'avez rien à régler.`,
          `Si vous pensez qu'il s'agit d'une erreur, adressez-vous à l'équipe du restaurant. La page du jour :\n${LINK}`,
        ),
      ],
      [
        "cancelled with its service",
        serviceCancelled(service, booking.mode),
        "Service annulé : Aristide, jeudi 3 décembre",
        text(
          `Le service du jeudi 3 décembre (Aristide) est annulé, et votre ${noun} avec lui. Vous n'avez rien à régler.`,
          `La page du jour :\n${LINK}`,
        ),
      ],
    ])("%s", (_notice, email, subject, body) => {
      expect(email).toEqual({ subject, text: body });
    });
  },
);

it.each([
  ["1er", "2026-10-01", "jeudi 1er octobre"],
  ["another day", "2027-01-04", "lundi 4 janvier"],
])("names the %s of the month in the subject and the lines", (_case, date, day) => {
  const email = bookingConfirmed({ ...SERVICE, date }, MENU, BEFORE);
  expect(email.subject).toBe(`Réservation confirmée : Aristide, ${day}`);
  expect(email.text).toContain(`Aristide\n${day}\n3 couverts`);
});
