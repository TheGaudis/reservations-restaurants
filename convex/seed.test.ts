import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { backend } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it("creates the two restaurants with their modes and default prices", async () => {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  expect(await t.query(api.restaurants.list)).toEqual([
    {
      slug: "aristide",
      name: "Aristide",
      description: "Selon les jours, un menu servi sur place ou des plats à emporter.",
      allowedModes: ["menu", "items"],
      defaultPrices: { student: 495, staff: 610, external: 990 },
    },
    {
      slug: "pedagogique",
      name: "Restaurant Pédagogique",
      description: "Un menu servi à table, réservé par nombre de couverts.",
      allowedModes: ["menu"],
      defaultPrices: { student: 495, staff: 610, external: 990 },
    },
  ]);
});

it("leaves an existing restaurant as an admin changed it", async () => {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  await t.run(async (ctx) => {
    const aristide = await ctx.db
      .query("restaurants")
      .withIndex("by_slug", (q) => q.eq("slug", "aristide"))
      .unique();
    if (aristide === null) throw new Error("aristide is missing");
    await ctx.db.patch("restaurants", aristide._id, { name: "Chez Aristide" });
  });
  await t.mutation(internal.seed.restaurants);
  const names = (await t.query(api.restaurants.list)).map((restaurant) => restaurant.name);
  expect(names).toEqual(["Chez Aristide", "Restaurant Pédagogique"]);
});

it("creates demo services from tomorrow on, closing at 10:00 in Paris", async () => {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  await t.mutation(internal.seed.demo);
  const services = await t.query(api.services.list, { from: "2026-10-05" });
  expect(
    services.map((service) => [service.date, service.restaurant, service.detail.mode]),
  ).toEqual([
    ["2026-10-06", "aristide", "items"],
    ["2026-10-06", "pedagogique", "menu"],
    ["2026-10-07", "pedagogique", "menu"],
    ["2026-10-08", "aristide", "menu"],
    ["2026-10-13", "pedagogique", "menu"],
  ]);
  expect(services.map((service) => new Date(service.closesAt).toISOString())).toEqual([
    "2026-10-06T08:00:00.000Z",
    "2026-10-06T08:00:00.000Z",
    "2026-10-07T08:00:00.000Z",
    "2026-10-08T08:00:00.000Z",
    "2026-10-13T08:00:00.000Z",
  ]);
});

it("adds no demo service to a backend that already has one", async () => {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  await t.mutation(internal.seed.demo);
  await t.mutation(internal.seed.demo);
  expect(await t.query(api.services.list, { from: "2026-10-05" })).toHaveLength(5);
});

it("creates the restaurants along with the demo services", async () => {
  const t = backend();
  await t.mutation(internal.seed.demo);
  expect(await t.query(api.restaurants.list)).toHaveLength(2);
  expect(await t.query(api.services.list, { from: "2026-10-05" })).toHaveLength(5);
});
