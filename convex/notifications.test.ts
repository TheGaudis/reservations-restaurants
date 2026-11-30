import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { sentEmails } from "./auth.helpers.js";
import { backend, signedIn, type Backend, openMenuDay } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris. The service below is on Tuesday 6 and closes at 10:00 that day.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const DAY = { restaurant: "pedagogique", date: "2026-10-06" };
const ONE_STUDENT = { students: 1, staff: 0, externals: 0 };
const PAGE = "https://site.example/reservations/pedagogique/2026-10-06";

/** Both restaurants, a staff member, a user, and a service of 20 seats at the Restaurant Pédagogique on 6 October. */
async function withService() {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const ana = await signedIn(t, "user", "Ana Petit");
  const bo = await signedIn(t, "user", "Bo Roux");
  const serviceId = await openMenuDay(staff.as, {
    ...DAY,
    menu: "Velouté, volaille, tarte",
    theme: "",
    note: "",
    capacity: 20,
  });
  return { t, staff, ana, bo, serviceId };
}

/** The emails sent once the scheduled functions have run, as `to`, subject and text. */
async function emailsAfter(t: Backend) {
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  return (await sentEmails(t)).map((email) => ({
    to: email.to,
    subject: email.subject ?? "",
    text: email.text ?? "",
  }));
}

const anaAddress = "user.ana.petit@lycee.example";
const boAddress = "user.bo.roux@lycee.example";

describe("a booking of one's own", () => {
  it("is confirmed to its account, with the seats, the amount, the cutoff and the page of the service", async () => {
    const { t, ana, serviceId } = await withService();
    await ana.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: { students: 1, staff: 0, externals: 2 },
      observation: "",
    });
    expect(await emailsAfter(t)).toEqual([
      {
        to: [anaAddress],
        subject: "Réservation confirmée : Restaurant Pédagogique, mardi 6 octobre",
        text: [
          "Bonjour,",
          "Votre réservation est enregistrée.",
          "Restaurant Pédagogique\nmardi 6 octobre\n3 couverts (1 élève, 2 extérieurs)\nÀ régler sur place : 24,75 €",
          `Vous pouvez modifier ou annuler votre réservation jusqu'au mardi 6 octobre à 10 h 00, sur le site (connectez-vous pour la voir) :\n${PAGE}`,
          "Les restaurants pédagogiques du lycée Aristide Briand",
        ].join("\n\n"),
      },
    ]);
  });

  it("emails nothing when the account itself changes or cancels it", async () => {
    const { t, ana, serviceId } = await withService();
    await ana.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: ONE_STUDENT,
      observation: "",
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const confirmed = (await sentEmails(t)).length;
    await ana.as.mutation(api.bookings.update, {
      session: null,
      serviceId,
      guests: { students: 2, staff: 0, externals: 0 },
      observation: "",
    });
    await ana.as.mutation(api.bookings.cancel, { session: null, serviceId });
    expect(await emailsAfter(t)).toHaveLength(confirmed);
  });
});

describe("a booking staff write", () => {
  it("is confirmed to the account staff booked for, and to nobody else", async () => {
    const { t, staff, serviceId, ana } = await withService();
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: { account: ana.userId },
      guests: ONE_STUDENT,
      observation: "",
    });
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: { name: "Zoé Lambert", className: "" },
      guests: ONE_STUDENT,
      observation: "",
    });
    const emails = await emailsAfter(t);
    expect(emails).toHaveLength(1);
    expect(emails[0]).toMatchObject({
      to: [anaAddress],
      subject: "Réservation confirmée : Restaurant Pédagogique, mardi 6 octobre",
    });
    expect(emails[0]?.text).toContain(
      "L'équipe du restaurant a enregistré une réservation à votre nom.",
    );
    expect(emails[0]?.text).toContain("1 couvert (1 élève)\nÀ régler sur place : 4,95 €");
  });

  it("tells the account of a change or a cancellation by staff, with the booking as it now stands", async () => {
    const { t, staff, serviceId, ana } = await withService();
    const bookingId = await ana.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: ONE_STUDENT,
      observation: "",
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const before = (await sentEmails(t)).length;
    // After the cutoff, when the account can no longer change it itself.
    vi.setSystemTime(Date.parse("2026-10-06T09:00:00.000Z"));
    await staff.as.mutation(api.staffBookings.update, {
      bookingId,
      guests: { students: 1, staff: 1, externals: 0 },
      observation: "",
    });
    await staff.as.mutation(api.staffBookings.cancel, { session: null, bookingId });
    const [changed, cancelled, ...others] = (await emailsAfter(t)).slice(before);
    expect(others).toEqual([]);
    expect(changed).toMatchObject({
      to: [anaAddress],
      subject: "Réservation modifiée : Restaurant Pédagogique, mardi 6 octobre",
    });
    expect(changed?.text).toContain(
      "2 couverts (1 élève, 1 personnel)\nÀ régler sur place : 11,05 €",
    );
    expect(changed?.text).toContain(
      `Les réservations en ligne sont closes pour ce jour. Pour tout changement, adressez-vous à l'équipe du restaurant.\n\nVotre réservation sur le site (connectez-vous pour la voir) :\n${PAGE}`,
    );
    expect(cancelled).toMatchObject({
      to: [anaAddress],
      subject: "Réservation annulée : Restaurant Pédagogique, mardi 6 octobre",
    });
    expect(cancelled?.text).toContain(
      "L'équipe du restaurant a annulé votre réservation du mardi 6 octobre (Restaurant Pédagogique). Vous n'avez rien à régler.",
    );
  });

  it("emails nobody about a booking typed by name", async () => {
    const { t, staff, serviceId } = await withService();
    const bookingId = await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: { name: "Zoé Lambert", className: "" },
      guests: ONE_STUDENT,
      observation: "",
    });
    await staff.as.mutation(api.staffBookings.update, {
      bookingId,
      guests: { students: 2, staff: 0, externals: 0 },
      observation: "",
    });
    await staff.as.mutation(api.staffBookings.cancel, { session: null, bookingId });
    expect(await emailsAfter(t)).toEqual([]);
  });

  it("emails nobody when staff book, change and cancel for themselves", async () => {
    const { t, staff, serviceId } = await withService();
    const bookingId = await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: { account: staff.userId },
      guests: ONE_STUDENT,
      observation: "",
    });
    await staff.as.mutation(api.staffBookings.update, {
      bookingId,
      guests: { students: 2, staff: 0, externals: 0 },
      observation: "",
    });
    await staff.as.mutation(api.staffBookings.cancel, { session: null, bookingId });
    expect(await emailsAfter(t)).toEqual([]);
  });
});

describe("a cancelled service", () => {
  it("is told to every account with an active booking, and to nobody else", async () => {
    const { t, staff, serviceId, ana, bo } = await withService();
    const carl = await signedIn(t, "user", "Carl Petit");
    await ana.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: ONE_STUDENT,
      observation: "",
    });
    await bo.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: ONE_STUDENT,
      observation: "",
    });
    await carl.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: ONE_STUDENT,
      observation: "",
    });
    await carl.as.mutation(api.bookings.cancel, { session: null, serviceId });
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: { name: "Zoé Lambert", className: "" },
      guests: ONE_STUDENT,
      observation: "",
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const before = (await sentEmails(t)).length;
    await staff.as.mutation(api.services.cancel, { serviceId });
    const emails = (await emailsAfter(t)).slice(before);
    expect(emails.map((email) => email.to[0]).toSorted()).toEqual([anaAddress, boAddress]);
    for (const email of emails) {
      expect(email.subject).toBe("Service annulé : Restaurant Pédagogique, mardi 6 octobre");
      expect(email.text).toContain(
        "Le service du mardi 6 octobre (Restaurant Pédagogique) est annulé, et votre réservation avec lui. Vous n'avez rien à régler.",
      );
      expect(email.text).toContain(PAGE);
    }
  });
});

describe("an email that cannot leave", () => {
  it("keeps the booking and drops the email when SITE_URL is unset", async () => {
    const { t, ana, serviceId } = await withService();
    vi.stubEnv("SITE_URL", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await ana.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: ONE_STUDENT,
      observation: "",
    });
    expect(await emailsAfter(t)).toEqual([]);
    expect(await ana.as.query(api.bookings.mine, {})).toHaveLength(1);
    expect(warn).toHaveBeenCalled();
  });

  it("keeps the booking and drops the email of an address outside the school domains", async () => {
    const { t, ana, serviceId } = await withService();
    vi.stubEnv("ALLOWED_EMAIL_DOMAINS", "autre.example");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await ana.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: ONE_STUDENT,
      observation: "",
    });
    expect(await emailsAfter(t)).toEqual([]);
    expect(await ana.as.query(api.bookings.mine, {})).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("outside ALLOWED_EMAIL_DOMAINS"));
  });

  it("sends nothing for a booking that is refused", async () => {
    const { t, ana, bo, serviceId } = await withService();
    await ana.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: { students: 20, staff: 0, externals: 0 },
      observation: "",
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const before = await sentEmails(t);
    await expect(
      bo.as.mutation(api.bookings.book, {
        session: null,
        serviceId,
        guests: ONE_STUDENT,
        observation: "",
      }),
    ).rejects.toThrow();
    expect(await emailsAfter(t)).toHaveLength(before.length);
  });

  it("is kept in devOutbox on a backend without a Resend key", async () => {
    const { t, ana, serviceId } = await withService();
    vi.stubEnv("RESEND_API_KEY", "");
    await ana.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: ONE_STUDENT,
      observation: "",
    });
    expect(await emailsAfter(t)).toEqual([]);
    expect(
      await t.query(internal.email.lastKept, { to: anaAddress, containing: "/pedagogique/" }),
    ).toMatchObject({ subject: "Réservation confirmée : Restaurant Pédagogique, mardi 6 octobre" });
    expect(
      await t.query(internal.email.lastKept, { to: anaAddress, containing: "/sign-up/" }),
    ).toBeNull();
  });
});
