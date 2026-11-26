import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { backend, menuDetail, signedIn } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const DAY = {
  restaurant: "pedagogique",
  date: "2026-10-08",
  menu: "Velouté, suprême de volaille, tarte fine",
  theme: "Automne",
  note: "",
  capacity: 30,
};

async function seeded() {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  return t;
}

describe("services.openMenu", () => {
  it("opens the day with the restaurant's prices, closing at 10:00 in Paris", async () => {
    const t = await seeded();
    const staff = await signedIn(t, "staff");
    const serviceId = await staff.as.mutation(api.services.openMenu, {
      ...DAY,
      menu: `  ${DAY.menu} `,
    });
    expect(
      await t.query(api.services.get, { restaurant: "pedagogique", date: "2026-10-08" }),
    ).toEqual({
      id: serviceId,
      restaurant: "pedagogique",
      date: "2026-10-08",
      theme: "Automne",
      note: "",
      closesAt: Date.parse("2026-10-08T08:00:00.000Z"),
      status: "open",
      detail: {
        mode: "menu",
        menu: DAY.menu,
        capacity: 30,
        seatsBooked: 0,
        prices: { student: 495, staff: 610, external: 990 },
      },
    });
  });

  it("keeps the prices of the day it opened when the restaurant's defaults change", async () => {
    const t = await seeded();
    const { as } = await signedIn(t, "staff");
    await as.mutation(api.services.openMenu, DAY);
    await t.run(async (ctx) => {
      const restaurant = await ctx.db
        .query("restaurants")
        .withIndex("by_slug", (q) => q.eq("slug", "pedagogique"))
        .unique();
      if (restaurant === null) throw new Error("missing restaurant");
      await ctx.db.patch("restaurants", restaurant._id, {
        defaultPrices: { student: 550, staff: 700, external: 1100 },
      });
    });
    const service = await t.query(api.services.get, { restaurant: "pedagogique", date: DAY.date });
    expect(service?.detail).toMatchObject({ prices: { student: 495, staff: 610, external: 990 } });
  });

  it("takes the prices staff typed instead of the restaurant's", async () => {
    const t = await seeded();
    const { as } = await signedIn(t, "staff");
    const typed = { student: 0, staff: 800, external: 1250 };
    await as.mutation(api.services.openMenu, { ...DAY, prices: typed });
    const service = await t.query(api.services.get, { restaurant: "pedagogique", date: DAY.date });
    expect(menuDetail(service).prices).toEqual(typed);
  });

  it("takes the cutoff staff chose", async () => {
    const t = await seeded();
    const { as } = await signedIn(t, "admin");
    const closesAt = Date.parse("2026-10-07T16:00:00.000Z");
    await as.mutation(api.services.openMenu, { ...DAY, closesAt });
    const service = await t.query(api.services.get, { restaurant: "pedagogique", date: DAY.date });
    expect(service?.closesAt).toBe(closesAt);
  });

  it("opens today", async () => {
    const t = await seeded();
    const { as } = await signedIn(t, "staff");
    await as.mutation(api.services.openMenu, { ...DAY, date: "2026-10-05" });
    expect(await t.query(api.services.list, { from: "2026-10-05" })).toHaveLength(1);
  });

  it.each([
    ["an unknown restaurant", { restaurant: "nowhere" }, "restaurantNotFound"],
    ["a date that is not a day", { date: "2026-02-31" }, "invalidDate"],
    ["a date in another format", { date: "08/10/2026" }, "invalidDate"],
    ["a day before today", { date: "2026-10-04" }, "pastDate"],
    ["an empty menu", { menu: "   " }, "menuRequired"],
    ["a menu over 600 characters", { menu: "a".repeat(601) }, "textTooLong"],
    ["a theme over 200 characters", { theme: "a".repeat(201) }, "textTooLong"],
    ["no seat", { capacity: 0 }, "invalidCapacity"],
    ["half a seat", { capacity: 12.5 }, "invalidCapacity"],
    ["more than 500 seats", { capacity: 501 }, "invalidCapacity"],
    ["a negative price", { prices: { student: -1, staff: 610, external: 990 } }, "invalidPrices"],
    [
      "a price in fractions of a cent",
      { prices: { student: 4.5, staff: 610, external: 990 } },
      "invalidPrices",
    ],
    [
      "a price over 1 000 €",
      { prices: { student: 495, staff: 610, external: 100_001 } },
      "invalidPrices",
    ],
    [
      "a cutoff after the day",
      { closesAt: Date.parse("2026-10-09T08:00:00.000Z") },
      "invalidCutoff",
    ],
  ])("refuses %s", async (_case, change, code) => {
    const t = await seeded();
    const { as } = await signedIn(t, "staff");
    const call = as.mutation(api.services.openMenu, { ...DAY, ...change });
    await expect(call).rejects.toMatchObject({ data: { code } });
    expect(await t.query(api.services.list, { from: "2026-01-01" })).toEqual([]);
  });

  it("refuses a second service for the same restaurant and day, even after a cancellation", async () => {
    const t = await seeded();
    const { as } = await signedIn(t, "staff");
    const serviceId = await as.mutation(api.services.openMenu, DAY);
    await expect(as.mutation(api.services.openMenu, DAY)).rejects.toMatchObject({
      data: { code: "alreadyOpen" },
    });
    await t.run((ctx) => ctx.db.patch("services", serviceId, { status: "cancelled" }));
    await expect(as.mutation(api.services.openMenu, DAY)).rejects.toMatchObject({
      data: { code: "alreadyOpen" },
    });
  });

  it("takes a cutoff on the last minute of the day", async () => {
    const t = await seeded();
    const { as } = await signedIn(t, "staff");
    const closesAt = Date.parse("2026-10-08T21:59:00.000Z");
    await as.mutation(api.services.openMenu, { ...DAY, closesAt });
    const service = await t.query(api.services.get, { restaurant: "pedagogique", date: DAY.date });
    expect(service?.closesAt).toBe(closesAt);
  });

  it("lets the other restaurant open the same day", async () => {
    const t = await seeded();
    const { as } = await signedIn(t, "staff");
    await as.mutation(api.services.openMenu, DAY);
    await as.mutation(api.services.openMenu, { ...DAY, restaurant: "aristide" });
    expect(await t.query(api.services.list, { from: DAY.date })).toHaveLength(2);
  });

  it.each([
    ["an anonymous caller", null, "unauthenticated"],
    ["a user", "user", "forbidden"],
  ] as const)("refuses %s", async (_case, role, code) => {
    const t = await seeded();
    const caller = role === null ? t : (await signedIn(t, role)).as;
    await expect(caller.mutation(api.services.openMenu, DAY)).rejects.toMatchObject({
      data: { code },
    });
    expect(await t.query(api.services.list, { from: "2026-01-01" })).toEqual([]);
  });
});
