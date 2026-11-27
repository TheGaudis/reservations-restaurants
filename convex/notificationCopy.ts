// The emails the site sends about bookings, in French: plain text, short, in the style of `emailCopy.ts`. Pure
// functions of what was booked; `notifications.ts` decides who gets which.

import { SIGNATURE } from "./emailCopy.ts";

interface Email {
  subject: string;
  text: string;
}

/** The service a booking is on, as an email names it. */
export interface NoticeService {
  restaurantName: string;
  /** `YYYY-MM-DD`, Paris. */
  date: string;
  /** Instant after which the account can no longer change the booking itself. */
  closesAt: number;
  /** The practical line staff wrote for the day (a time, a place to pick up); empty when there is none. */
  note: string;
  /** The page of the service on the site, where the booking shows. */
  url: string;
}

/** What a booking holds, as an email states it: seats of a menu day, or the lines of an order. */
export type NoticeBooking =
  | {
      mode: "menu";
      guests: { students: number; staff: number; externals: number };
      seats: number;
      /** Amount to pay on site, in cents. */
      total: number;
    }
  | {
      mode: "items";
      /** `name`: `null` for an item removed since. */
      lines: { name: string | null; quantity: number; choices: string[] }[];
      total: number;
    };

const DAY = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const INSTANT = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Europe/Paris",
});
const EUROS = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((candidate) => candidate.type === type)?.value ?? "";
}

/** « 1er » for the first of the month, the number otherwise. */
function dayNumber(parts: Intl.DateTimeFormatPart[]): string {
  const day = part(parts, "day");
  return day === "1" ? "1er" : day;
}

/**
 * « jeudi 1er octobre ». No year: a service is booked days ahead at most, and the weekday leaves no doubt.
 */
export function frenchDay(date: string): string {
  const parts = DAY.formatToParts(new Date(`${date}T12:00:00.000Z`));
  return [part(parts, "weekday"), dayNumber(parts), part(parts, "month")].join(" ");
}

/** « lundi 5 octobre à 10 h 00 », Paris time. */
export function frenchInstant(instant: number): string {
  const parts = INSTANT.formatToParts(new Date(instant));
  return `${part(parts, "weekday")} ${dayNumber(parts)} ${part(parts, "month")} à ${part(parts, "hour")} h ${part(parts, "minute")}`;
}

/** « 14,85 € », from cents. */
export function euros(cents: number): string {
  return EUROS.format(cents / 100);
}

function count(value: number, one: string, many: string): string {
  return `${value} ${value === 1 ? one : many}`;
}

/** « 3 couverts (1 élève, 2 extérieurs) », the tiers left out when there is one. */
function seatsLine(booking: Extract<NoticeBooking, { mode: "menu" }>): string {
  const tiers = [
    [booking.guests.students, "élève", "élèves"],
    [booking.guests.staff, "personnel", "personnels"],
    [booking.guests.externals, "extérieur", "extérieurs"],
  ] as const;
  const held = tiers.filter(([value]) => value > 0);
  const seats = count(booking.seats, "couvert", "couverts");
  if (held.length === 0) return seats;
  return `${seats} (${held.map(([value, one, many]) => count(value, one, many)).join(", ")})`;
}

/** « 2 × Lasagnes (frites, sans oignons) », one per line of an order. */
function orderLines(booking: Extract<NoticeBooking, { mode: "items" }>): string {
  return booking.lines
    .map((line) => {
      const name = line.name ?? "Plat retiré";
      const choices = line.choices.length === 0 ? "" : ` (${line.choices.join(", ")})`;
      return `${line.quantity} × ${name}${choices}`;
    })
    .join("\n");
}

type Mode = NoticeBooking["mode"];

/** A booking of a menu day is a « réservation », one of a takeaway day a « commande »: both feminine. */
const NOUN = { menu: "réservation", items: "commande" } as const satisfies Record<Mode, string>;

function capitalised(word: string): string {
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
}

/** The lines that describe the booking: where, when, how many, how much. */
function bookingLines(service: NoticeService, booking: NoticeBooking): string {
  return [
    service.restaurantName,
    frenchDay(service.date),
    ...(service.note === "" ? [] : [service.note]),
    booking.mode === "menu" ? seatsLine(booking) : orderLines(booking),
    `À régler sur place : ${euros(booking.total)}`,
  ].join("\n");
}

/**
 * Until when the account can change the booking itself, and where; at `now`, the cutoff may be past. The link lands
 * on a page that shows the booking only once signed in.
 */
function changeLine(service: NoticeService, mode: Mode, now: number): string {
  if (now >= service.closesAt) {
    return `Les ${NOUN[mode]}s en ligne sont closes pour ce jour. Pour tout changement, adressez-vous à l'équipe du restaurant.\n\nVotre ${NOUN[mode]} sur le site (connectez-vous pour la voir) :\n${service.url}`;
  }
  return `Vous pouvez modifier ou annuler votre ${NOUN[mode]} jusqu'au ${frenchInstant(service.closesAt)}, sur le site (connectez-vous pour la voir) :\n${service.url}`;
}

function email(subject: string, paragraphs: string[]): Email {
  return { subject, text: ["Bonjour,", ...paragraphs, SIGNATURE].join("\n\n") };
}

function subjectOf(prefix: string, service: NoticeService): string {
  return `${prefix} : ${service.restaurantName}, ${frenchDay(service.date)}`;
}

/** The account booked for itself. */
export function bookingConfirmed(
  service: NoticeService,
  booking: NoticeBooking,
  now: number,
): Email {
  const noun = NOUN[booking.mode];
  return email(subjectOf(`${capitalised(noun)} confirmée`, service), [
    `Votre ${noun} est enregistrée.`,
    bookingLines(service, booking),
    changeLine(service, booking.mode, now),
  ]);
}

/** Staff booked for the account. */
export function bookingAddedByStaff(
  service: NoticeService,
  booking: NoticeBooking,
  now: number,
): Email {
  const noun = NOUN[booking.mode];
  return email(subjectOf(`${capitalised(noun)} confirmée`, service), [
    `L'équipe du restaurant a enregistré une ${noun} à votre nom.`,
    bookingLines(service, booking),
    changeLine(service, booking.mode, now),
  ]);
}

/** Staff changed the account's booking. */
export function bookingChangedByStaff(
  service: NoticeService,
  booking: NoticeBooking,
  now: number,
): Email {
  const noun = NOUN[booking.mode];
  return email(subjectOf(`${capitalised(noun)} modifiée`, service), [
    `L'équipe du restaurant a modifié votre ${noun}. La voici :`,
    bookingLines(service, booking),
    changeLine(service, booking.mode, now),
  ]);
}

/** Staff cancelled the account's booking. */
export function bookingCancelledByStaff(service: NoticeService, mode: Mode): Email {
  const noun = NOUN[mode];
  return email(subjectOf(`${capitalised(noun)} annulée`, service), [
    `L'équipe du restaurant a annulé votre ${noun} du ${frenchDay(service.date)} (${service.restaurantName}). Vous n'avez rien à régler.`,
    `Si vous pensez qu'il s'agit d'une erreur, adressez-vous à l'équipe du restaurant. La page du jour :\n${service.url}`,
  ]);
}

/** Staff cancelled the whole service, and the account's booking with it. */
export function serviceCancelled(service: NoticeService, mode: Mode): Email {
  return email(subjectOf("Service annulé", service), [
    `Le service du ${frenchDay(service.date)} (${service.restaurantName}) est annulé, et votre ${NOUN[mode]} avec lui. Vous n'avez rien à régler.`,
    `La page du jour :\n${service.url}`,
  ]);
}

/** The evening before the service. */
export function reminder(service: NoticeService, booking: NoticeBooking, now: number): Email {
  return email(subjectOf("Rappel pour demain", service), [
    booking.mode === "menu"
      ? "Vous avez réservé pour demain."
      : "Vous avez commandé des plats à emporter pour demain.",
    bookingLines(service, booking),
    changeLine(service, booking.mode, now),
  ]);
}
