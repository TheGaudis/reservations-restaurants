import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { backend, menuDetail, signedIn, openMenuDay } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const PRICES = { student: 495, staff: 610, external: 990 };
const ONE_STUDENT = { students: 1, staff: 0, externals: 0 };

/** The Restaurant Pédagogique open on Thursday 8 October 2026 with `capacity` seats, and a staff session. */
async function withService(capacity = 10) {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Dominique Equipe");
  const serviceId = await openMenuDay(staff.as, {
    restaurant: "pedagogique",
    date: "2026-10-08",
    menu: "Velouté",
    theme: "",
    note: "",
    capacity,
  });
  /** What the edit form sends when nothing changed. */
  const unchanged = {
    serviceId,
    menu: "Velouté",
    theme: "",
    note: "",
    capacity,
    closesAt: Date.parse("2026-10-08T08:00:00.000Z"),
    prices: PRICES,
  };
  return { t, staff, serviceId, unchanged };
}

async function book(
  t: Awaited<ReturnType<typeof withService>>["t"],
  serviceId: string,
  name: string,
  students = 1,
) {
  const { as } = await signedIn(t, "user", name);
  const service = await t.query(api.services.get, {
    restaurant: "pedagogique",
    date: "2026-10-08",
  });
  if (service === null || service.id !== serviceId) throw new Error("missing service");
  return await as.mutation(api.bookings.book, {
    session: null,
    serviceId: service.id,
    guests: { ...ONE_STUDENT, students },
    observation: "",
  });
}

const read = (t: Awaited<ReturnType<typeof withService>>["t"]) =>
  t.query(api.services.get, { restaurant: "pedagogique", date: "2026-10-08" });

describe("services.updateMenu", () => {
  it("changes the texts, the seats, the prices and the cutoff, not the day", async () => {
    const { t, staff, unchanged } = await withService();
    const closesAt = Date.parse("2026-10-07T16:30:00.000Z");
    const prices = { student: 500, staff: 650, external: 1000 };
    await staff.as.mutation(api.services.updateMenu, {
      ...unchanged,
      menu: " Velouté de potimarron\nTarte fine ",
      theme: " Automne ",
      note: "Service à 12 h 15",
      capacity: 24,
      closesAt,
      prices,
    });
    expect(await read(t)).toMatchObject({
      date: "2026-10-08",
      theme: "Automne",
      note: "Service à 12 h 15",
      closesAt,
      status: "open",
      detail: { menu: "Velouté de potimarron\nTarte fine", capacity: 24, prices },
    });
  });

  it("lowers the seats down to those booked, not below", async () => {
    const { t, staff, serviceId, unchanged } = await withService(10);
    await book(t, serviceId, "Ana", 3);
    await book(t, serviceId, "Bo", 2);
    await expect(
      staff.as.mutation(api.services.updateMenu, { ...unchanged, capacity: 4 }),
    ).rejects.toMatchObject({ data: { code: "capacityBelowBooked" } });
    expect(menuDetail(await read(t)).capacity).toBe(10);
    await staff.as.mutation(api.services.updateMenu, { ...unchanged, capacity: 5 });
    expect((await read(t))?.detail).toMatchObject({ capacity: 5, seatsBooked: 5 });
  });

  it("never leaves fewer seats than booked when a booking lands at the same time", async () => {
    const { t, staff, serviceId, unchanged } = await withService(10);
    await book(t, serviceId, "Ana", 4);
    const { as } = await signedIn(t, "user", "Bo");
    const results = await Promise.allSettled([
      as.mutation(api.bookings.book, {
        session: null,
        serviceId,
        guests: { ...ONE_STUDENT, students: 2 },
        observation: "",
      }),
      staff.as.mutation(api.services.updateMenu, { ...unchanged, capacity: 5 }),
    ]);
    const service = await read(t);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(menuDetail(service).seatsBooked).toBeLessThanOrEqual(menuDetail(service).capacity);
  });

  it("frees the seats of a cancelled booking for a lower capacity", async () => {
    const { t, staff, serviceId, unchanged } = await withService(10);
    await book(t, serviceId, "Ana", 6);
    await t.run(async (ctx) => {
      const bookings = await ctx.db.query("bookings").collect();
      for (const booking of bookings)
        await ctx.db.patch("bookings", booking._id, { status: "cancelled" });
    });
    await staff.as.mutation(api.services.updateMenu, { ...unchanged, capacity: 2 });
    expect(menuDetail(await read(t)).capacity).toBe(2);
  });

  it("keeps the prices once a booking holds seats, and lets the rest change", async () => {
    const { t, staff, serviceId, unchanged } = await withService();
    await book(t, serviceId, "Ana");
    await expect(
      staff.as.mutation(api.services.updateMenu, {
        ...unchanged,
        prices: { ...PRICES, external: 1200 },
      }),
    ).rejects.toMatchObject({ data: { code: "pricesLocked" } });
    await staff.as.mutation(api.services.updateMenu, { ...unchanged, menu: "Gratin" });
    expect((await read(t))?.detail).toMatchObject({ menu: "Gratin", prices: PRICES });
  });

  it.each([
    ["an empty menu", { menu: " " }, "menuRequired"],
    ["a note over 200 characters", { note: "a".repeat(201) }, "textTooLong"],
    ["no seat", { capacity: 0 }, "invalidCapacity"],
    ["a negative price", { prices: { ...PRICES, staff: -5 } }, "invalidPrices"],
    [
      "a cutoff after the day",
      { closesAt: Date.parse("2026-10-09T08:00:00.000Z") },
      "invalidCutoff",
    ],
    [
      "a cutoff more than 60 days before the day",
      { closesAt: Date.parse("2026-08-01T08:00:00.000Z") },
      "invalidCutoff",
    ],
  ])("refuses %s and changes nothing", async (_, change, code) => {
    const { t, staff, unchanged } = await withService();
    const before = await read(t);
    await expect(
      staff.as.mutation(api.services.updateMenu, { ...unchanged, ...change }),
    ).rejects.toMatchObject({ data: { code } });
    expect(await read(t)).toEqual(before);
  });

  it("accepts a cutoff already past: the day is then booked by staff only", async () => {
    const { t, staff, unchanged } = await withService();
    const closesAt = Date.parse("2026-10-05T06:00:00.000Z");
    await staff.as.mutation(api.services.updateMenu, { ...unchanged, closesAt });
    expect((await read(t))?.closesAt).toBe(closesAt);
  });

  it("refuses a cancelled service", async () => {
    const { t, staff, serviceId, unchanged } = await withService();
    await t.run((ctx) => ctx.db.patch("services", serviceId, { status: "cancelled" }));
    await expect(
      staff.as.mutation(api.services.updateMenu, { ...unchanged, menu: "Gratin" }),
    ).rejects.toMatchObject({ data: { code: "serviceCancelled" } });
  });

  it.each([
    ["an anonymous caller", null, "unauthenticated", "Velouté"],
    ["a user", "user", "forbidden", "Velouté"],
    ["staff", "staff", "allowed", "Gratin"],
    ["an admin", "admin", "allowed", "Gratin"],
  ] as const)("with %s: %s", async (_, role, expected, menu) => {
    const { t, unchanged } = await withService();
    const caller = role === null ? t : (await signedIn(t, role, "Sacha Autre")).as;
    const outcome = await caller
      .mutation(api.services.updateMenu, { ...unchanged, menu: "Gratin" })
      .then(
        () => "allowed",
        (error: unknown) => (error instanceof ConvexError ? String(error.data.code) : "thrown"),
      );
    expect(outcome).toBe(expected);
    expect(menuDetail(await read(t)).menu).toBe(menu);
  });
});
