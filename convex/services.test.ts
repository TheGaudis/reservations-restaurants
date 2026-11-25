import { afterEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { backend, sessionOf, type Backend } from "./test.setup.ts";

afterEach(() => {
  vi.unstubAllEnvs();
});

const PRICES = { student: 495, staff: 610, external: 990 };

// Strings that only staff may read: none of them may appear in a public answer.
const PRIVATE = [
  "Florian Opener",
  "opener@example.test",
  "Camille Booker",
  "camille.booker@example.test",
  "2 MHR",
  "Allergie aux noix",
];

/** Both restaurants, each with a service on 6 October 2026; the one of « pedagogique » is booked. */
async function seeded(t: Backend) {
  await t.mutation(internal.seed.restaurants);
  return await t.run(async (ctx) => {
    const restaurants = await ctx.db.query("restaurants").withIndex("by_slug").collect();
    const [aristide, pedagogique] = restaurants;
    if (aristide === undefined || pedagogique === undefined) throw new Error("missing restaurants");
    const opener = await ctx.db.insert("users", {
      name: "Florian Opener",
      email: "opener@example.test",
      role: "staff",
    });
    const common = {
      date: "2026-10-06",
      theme: "Automne",
      note: "",
      closesAt: Date.parse("2026-10-06T08:00:00.000Z"),
      status: "open" as const,
    };
    const menuService = await ctx.db.insert("services", {
      ...common,
      restaurantId: pedagogique._id,
      detail: {
        mode: "menu",
        menu: "Velouté, volaille, tarte",
        capacity: 30,
        seatsBooked: 3,
        prices: PRICES,
      },
    });
    await ctx.db.insert("services", {
      ...common,
      restaurantId: aristide._id,
      detail: {
        mode: "menu",
        menu: "Salade, blanquette",
        capacity: 24,
        seatsBooked: 0,
        prices: PRICES,
      },
    });
    const booking = {
      userId: opener,
      name: "Camille Booker",
      className: "2 MHR",
      contact: "camille.booker@example.test",
      observation: "Allergie aux noix",
      status: "active" as const,
    };
    await ctx.db.insert("bookings", {
      ...booking,
      serviceId: menuService,
      detail: { mode: "menu", seats: 3, guests: { students: 3, staff: 0, externals: 0 } },
      total: 1485,
    });
    return { menuService };
  });
}

describe("services.get", () => {
  it("returns a menu service with its counters and copied prices", async () => {
    const t = backend();
    const { menuService } = await seeded(t);
    expect(
      await t.query(api.services.get, { restaurant: "pedagogique", date: "2026-10-06" }),
    ).toEqual({
      id: menuService,
      restaurant: "pedagogique",
      date: "2026-10-06",
      theme: "Automne",
      note: "",
      closesAt: Date.parse("2026-10-06T08:00:00.000Z"),
      status: "open",
      detail: {
        mode: "menu",
        menu: "Velouté, volaille, tarte",
        capacity: 30,
        seatsBooked: 3,
        prices: PRICES,
      },
    });
  });

  it.each([
    ["an unknown restaurant", "nowhere", "2026-10-06"],
    ["a day without service", "pedagogique", "2026-10-07"],
  ])("returns null for %s", async (_case, restaurant, date) => {
    const t = backend();
    await seeded(t);
    expect(await t.query(api.services.get, { restaurant, date })).toBeNull();
  });
});

describe("services.list", () => {
  it.each([
    ["both restaurants from a day on", { from: "2026-10-06" }, ["aristide", "pedagogique"]],
    ["one restaurant", { from: "2026-10-06", restaurant: "aristide" }, ["aristide"]],
    ["an unknown restaurant", { from: "2026-10-06", restaurant: "nowhere" }, []],
    ["nothing before `from`", { from: "2026-10-07" }, []],
    ["nothing after `to`", { from: "2026-10-01", to: "2026-10-05" }, []],
    [
      "a range that holds the day",
      { from: "2026-10-06", to: "2026-10-06" },
      ["aristide", "pedagogique"],
    ],
  ])("lists %s", async (_case, args, expected) => {
    const t = backend();
    await seeded(t);
    const services = await t.query(api.services.list, args);
    expect(services.map((service) => service.restaurant)).toEqual(expected);
  });

  it("keeps a cancelled service, marked as such", async () => {
    const t = backend();
    const { menuService } = await seeded(t);
    await t.run((ctx) => ctx.db.patch("services", menuService, { status: "cancelled" }));
    const services = await t.query(api.services.list, {
      from: "2026-10-06",
      restaurant: "pedagogique",
    });
    expect(services.map((service) => service.status)).toEqual(["cancelled"]);
  });
});

describe("public answers", () => {
  it("carry no booking field and no staff-only field", async () => {
    const t = backend();
    await seeded(t);
    const answers = JSON.stringify([
      await t.query(api.restaurants.list),
      await t.query(api.services.list, { from: "2026-01-01" }),
      await t.query(api.services.get, { restaurant: "pedagogique", date: "2026-10-06" }),
      await t.query(api.services.get, { restaurant: "aristide", date: "2026-10-06" }),
    ]);
    for (const secret of [...PRIVATE, "userId", "contact", "observation"]) {
      expect(answers).not.toContain(secret);
    }
  });

  it("are the same for an anonymous caller and for staff", async () => {
    const t = backend();
    await seeded(t);
    const staff = await t.run(async (ctx) => {
      const user = await ctx.db.query("users").first();
      if (user === null) throw new Error("missing user");
      return user._id;
    });
    const asStaff = await sessionOf(t, staff);
    const args = { from: "2026-01-01" };
    expect(await asStaff.query(api.services.list, args)).toEqual(
      await t.query(api.services.list, args),
    );
  });
});
