import { afterEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { sentEmails } from "./auth.helpers.js";
import { backend, signedIn, type Backend, openMenuDay } from "./test.setup.ts";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const ONE_STUDENT = { students: 1, staff: 0, externals: 0 };

/**
 * At `opened` (UTC), both restaurants, a staff member, and the accounts of `names`, each booked on a service of
 * the Restaurant Pédagogique on `date`.
 */
async function bookedOn(opened: string, date: string, names: string[] = ["Ana Petit"]) {
  vi.useFakeTimers({ now: Date.parse(opened) });
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const serviceId = await openMenuDay(staff.as, {
    restaurant: "pedagogique",
    date,
    menu: "Velouté, volaille, tarte",
    theme: "",
    note: "",
    capacity: 20,
  });
  for (const name of names) {
    const user = await signedIn(t, "user", name);
    await user.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: ONE_STUDENT,
      observation: "",
    });
  }
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  return { t, staff, serviceId, confirmations: (await sentEmails(t)).length };
}

/** Runs the reminders at `instant` (UTC) and answers the emails they sent. */
async function remindAt(t: Backend, instant: string, confirmations: number) {
  vi.setSystemTime(Date.parse(instant));
  const asked = await t.mutation(internal.reminders.send, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const emails = (await sentEmails(t)).slice(confirmations);
  expect(emails).toHaveLength(asked);
  return emails;
}

describe("the hour of the reminders", () => {
  it.each([
    ["winter, 16:00 UTC is 17:00 in Paris", "2026-11-25T16:00:00.000Z", "2026-11-26", 1],
    ["winter, 15:00 UTC is 16:00 in Paris", "2026-11-25T15:00:00.000Z", "2026-11-26", 0],
    ["summer, 15:00 UTC is 17:00 in Paris", "2027-06-14T15:00:00.000Z", "2027-06-15", 1],
    ["summer, 16:00 UTC is 18:00 in Paris", "2027-06-14T16:00:00.000Z", "2027-06-15", 0],
    // The clocks go back on Sunday 25 October 2026 at 3:00: on Saturday Paris is still UTC+2.
    ["the eve of the autumn change", "2026-10-24T15:00:00.000Z", "2026-10-25", 1],
    ["the eve of the autumn change, an hour late", "2026-10-24T16:00:00.000Z", "2026-10-25", 0],
    ["the day of the autumn change", "2026-10-25T16:00:00.000Z", "2026-10-26", 1],
    // The clocks go forward on Sunday 28 March 2027 at 2:00: on Saturday Paris is still UTC+1.
    ["the eve of the spring change", "2027-03-27T16:00:00.000Z", "2027-03-28", 1],
    ["the eve of the spring change, an hour early", "2027-03-27T15:00:00.000Z", "2027-03-28", 0],
    ["the day of the spring change", "2027-03-28T15:00:00.000Z", "2027-03-29", 1],
  ])("%s: %s reminds %s", async (_, instant, date, expected) => {
    const opened = new Date(Date.parse(instant) - 3 * 24 * 3600 * 1000).toISOString();
    const { t, confirmations } = await bookedOn(opened, date);
    expect(await remindAt(t, instant, confirmations)).toHaveLength(expected);
  });
});

describe("the reminders", () => {
  const EVE = "2026-11-25T16:00:00.000Z";
  const DAY = "2026-11-26";

  it("remind each account with an active booking tomorrow, with its seats, its amount and the page", async () => {
    const { t, confirmations } = await bookedOn("2026-11-23T08:00:00.000Z", DAY, [
      "Ana Petit",
      "Bo Roux",
    ]);
    const emails = await remindAt(t, EVE, confirmations);
    expect(emails.map((email) => email.to[0]).toSorted()).toEqual([
      "user.ana.petit@lycee.example",
      "user.bo.roux@lycee.example",
    ]);
    expect(emails[0]).toMatchObject({
      subject: "Rappel pour demain : Restaurant Pédagogique, jeudi 26 novembre",
      text: [
        "Bonjour,",
        "Vous avez réservé pour demain.",
        "Restaurant Pédagogique\njeudi 26 novembre\n1 couvert (1 élève)\nÀ régler sur place : 4,95 €",
        "Vous pouvez modifier ou annuler votre réservation jusqu'au jeudi 26 novembre à 10 h 00, sur le site (connectez-vous pour la voir) :\nhttps://site.example/reservations/pedagogique/2026-11-26",
        "Les restaurants pédagogiques du lycée Aristide Briand",
      ].join("\n\n"),
    });
  });

  it("never remind twice, even when run again", async () => {
    const { t, confirmations } = await bookedOn("2026-11-23T08:00:00.000Z", DAY);
    expect(await remindAt(t, EVE, confirmations)).toHaveLength(1);
    expect(await remindAt(t, "2026-11-25T16:00:30.000Z", confirmations + 1)).toEqual([]);
  });

  it("leave out cancelled bookings, names typed by staff, cancelled services and other days", async () => {
    const { t, staff, serviceId, confirmations } = await bookedOn("2026-11-23T08:00:00.000Z", DAY, [
      "Ana Petit",
      "Bo Roux",
    ]);
    const bo = await t.run(async (ctx) => {
      const bookings = await ctx.db
        .query("bookings")
        .withIndex("by_service", (q) => q.eq("serviceId", serviceId))
        .collect();
      return bookings[1]?._id;
    });
    if (bo === undefined) throw new Error("no booking");
    await staff.as.mutation(api.staffBookings.cancel, { session: null, bookingId: bo });
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: { name: "Zoé Lambert", className: "" },
      guests: ONE_STUDENT,
      observation: "",
    });
    // Aristide: cancelled tomorrow, and open the day after.
    const open = async (date: string): Promise<Id<"services">> =>
      await openMenuDay(staff.as, {
        restaurant: "aristide",
        date,
        menu: "Menu",
        theme: "",
        note: "",
        capacity: 20,
      });
    const cancelled = await open(DAY);
    const later = await open("2026-11-27");
    const carl = await signedIn(t, "user", "Carl Petit");
    for (const id of [cancelled, later]) {
      await carl.as.mutation(api.bookings.book, {
        session: null,
        serviceId: id,
        guests: ONE_STUDENT,
        observation: "",
      });
    }
    await staff.as.mutation(api.services.cancel, { serviceId: cancelled });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const before = (await sentEmails(t)).length;
    const emails = await remindAt(t, EVE, before);
    expect(emails.map((email) => email.to[0])).toEqual(["user.ana.petit@lycee.example"]);
    expect(confirmations).toBeLessThan(before);
  });
});
