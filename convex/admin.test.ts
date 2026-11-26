import { ConvexError } from "convex/values";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { backend, menuDetail, signedIn, type Backend } from "./test.setup.ts";

afterEach(() => {
  vi.unstubAllEnvs();
});

async function outcome(run: Promise<unknown>): Promise<string> {
  try {
    await run;
    return "allowed";
  } catch (error) {
    if (error instanceof ConvexError) return String(error.data.code);
    throw error;
  }
}

const PEDAGOGIQUE_CHANGE = {
  slug: "pedagogique",
  name: "Le Pédagogique",
  description: "Un menu servi à table.",
  defaultPrices: { student: 500, staff: 650, external: 1000 },
};

function roleOf(t: Backend, userId: Id<"users">) {
  return t.run(async (ctx) => (await ctx.db.get("users", userId))?.role);
}

describe("access", () => {
  type Caller = Pick<Backend, "query" | "mutation">;
  const calls: [string, (as: Caller, userId: Id<"users">) => Promise<unknown>][] = [
    ["accounts", (as) => as.query(api.admin.accounts, {})],
    ["setRole", (as, userId) => as.mutation(api.admin.setRole, { userId, role: "staff" })],
    ["updateRestaurant", (as) => as.mutation(api.admin.updateRestaurant, PEDAGOGIQUE_CHANGE)],
  ];

  it.each(calls)("%s refuses an anonymous caller", async (_, call) => {
    const t = backend();
    const { userId } = await signedIn(t, "user", "Ana Petit");
    expect(await outcome(call(t, userId))).toBe("unauthenticated");
  });

  it.each(
    calls.flatMap(([name, call]) => [
      [name, "user", call] as const,
      [name, "staff", call] as const,
    ]),
  )("%s refuses a %s account", async (_, role, call) => {
    const t = backend();
    const { userId } = await signedIn(t, "user", "Ana Petit");
    const { as } = await signedIn(t, role, "Bo Roux");
    expect(await outcome(call(as, userId))).toBe("forbidden");
    expect(await roleOf(t, userId)).toBe("user");
  });

  it.each(calls)("%s is allowed to an admin", async (_, call) => {
    const t = backend();
    await t.mutation(internal.seed.restaurants);
    const { userId } = await signedIn(t, "user", "Ana Petit");
    const { as } = await signedIn(t, "admin", "Bo Roux");
    expect(await outcome(call(as, userId))).toBe("allowed");
  });
});

describe("accounts", () => {
  it("lists the confirmed accounts by name, with their address, class, tier and role, and nothing else", async () => {
    const t = backend();
    const { as, userId: adminId } = await signedIn(t, "admin", "Zoé Admin");
    const elodie = await t.run((ctx) =>
      ctx.db.insert("users", {
        name: "Élodie Martin",
        email: "elodie@lycee.example",
        role: "user",
        tier: "student",
        className: "1 CAP",
      }),
    );
    await t.run((ctx) => ctx.db.insert("users", { name: "", email: "", role: "user" }));
    const unnamed = await t.run((ctx) =>
      ctx.db.insert("users", { name: "", email: "nouveau@lycee.example", role: "user" }),
    );
    expect(await as.query(api.admin.accounts, {})).toEqual([
      {
        id: unnamed,
        name: "",
        email: "nouveau@lycee.example",
        className: null,
        tier: null,
        role: "user",
      },
      {
        id: elodie,
        name: "Élodie Martin",
        email: "elodie@lycee.example",
        className: "1 CAP",
        tier: "student",
        role: "user",
      },
      {
        id: adminId,
        name: "Zoé Admin",
        email: "admin.zoé.admin@lycee.example",
        className: "2 MHR",
        tier: null,
        role: "admin",
      },
    ]);
  });
});

describe("setRole", () => {
  it.each([
    ["user", "staff"],
    ["staff", "admin"],
    ["staff", "user"],
    ["admin", "staff"],
  ] as const)("turns a %s into %s", async (from, to) => {
    const t = backend();
    const { as } = await signedIn(t, "admin", "Ana Admin");
    const { userId } = await signedIn(t, from, "Bo Roux");
    await as.mutation(api.admin.setRole, { userId, role: to });
    expect(await roleOf(t, userId)).toBe(to);
  });

  it("refuses an account that never confirmed its address, or that was removed", async () => {
    const t = backend();
    const { as } = await signedIn(t, "admin");
    const unconfirmed = await t.run((ctx) =>
      ctx.db.insert("users", { name: "", email: "", role: "user" }),
    );
    expect(
      await outcome(as.mutation(api.admin.setRole, { userId: unconfirmed, role: "staff" })),
    ).toBe("accountNotFound");
    const { userId: removed } = await signedIn(t, "user", "Bo Roux");
    await t.run((ctx) => ctx.db.delete("users", removed));
    expect(await outcome(as.mutation(api.admin.setRole, { userId: removed, role: "staff" }))).toBe(
      "accountNotFound",
    );
  });

  it("refuses to take the role of the last admin, who keeps it", async () => {
    const t = backend();
    const { as, userId } = await signedIn(t, "admin");
    for (const role of ["staff", "user"] as const) {
      expect(await outcome(as.mutation(api.admin.setRole, { userId, role }))).toBe("lastAdmin");
    }
    expect(await roleOf(t, userId)).toBe("admin");
  });

  it("lets an admin step down while another admin remains", async () => {
    const t = backend();
    const { as, userId } = await signedIn(t, "admin", "Ana Admin");
    await signedIn(t, "admin", "Bo Admin");
    await as.mutation(api.admin.setRole, { userId, role: "staff" });
    expect(await roleOf(t, userId)).toBe("staff");
    // No longer an admin: the next change is refused.
    expect(await outcome(as.mutation(api.admin.setRole, { userId, role: "admin" }))).toBe(
      "forbidden",
    );
  });

  it("keeps one admin when the last two demote each other at the same moment", async () => {
    const t = backend();
    const ana = await signedIn(t, "admin", "Ana Admin");
    const bo = await signedIn(t, "admin", "Bo Admin");
    const results = await Promise.allSettled([
      ana.as.mutation(api.admin.setRole, { userId: bo.userId, role: "user" }),
      bo.as.mutation(api.admin.setRole, { userId: ana.userId, role: "user" }),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const roles = [await roleOf(t, ana.userId), await roleOf(t, bo.userId)];
    expect(roles.filter((role) => role === "admin")).toHaveLength(1);
  });

  it("keeps one admin when the last two step down at the same moment", async () => {
    const t = backend();
    const ana = await signedIn(t, "admin", "Ana Admin");
    const bo = await signedIn(t, "admin", "Bo Admin");
    const results = await Promise.allSettled([
      ana.as.mutation(api.admin.setRole, { userId: ana.userId, role: "staff" }),
      bo.as.mutation(api.admin.setRole, { userId: bo.userId, role: "staff" }),
    ]);
    expect(results.map((result) => result.status).toSorted()).toEqual(["fulfilled", "rejected"]);
    const roles = [await roleOf(t, ana.userId), await roleOf(t, bo.userId)];
    expect(roles.toSorted()).toEqual(["admin", "staff"]);
  });
});

describe("updateRestaurant", () => {
  async function withRestaurants() {
    const t = backend();
    await t.mutation(internal.seed.restaurants);
    const admin = await signedIn(t, "admin");
    return { t, admin };
  }

  function restaurant(t: Backend, slug: string) {
    return t.run((ctx) =>
      ctx.db
        .query("restaurants")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .unique(),
    );
  }

  it("changes the name, description and default prices, trimmed, and leaves the slug and the other restaurant", async () => {
    const { t, admin } = await withRestaurants();
    const before = await restaurant(t, "aristide");
    await admin.as.mutation(api.admin.updateRestaurant, {
      ...PEDAGOGIQUE_CHANGE,
      name: "  Le Pédagogique ",
      description: " Un menu servi à table. ",
    });
    expect(await t.query(api.restaurants.list, {})).toContainEqual({
      slug: "pedagogique",
      name: "Le Pédagogique",
      description: "Un menu servi à table.",
      defaultPrices: { student: 500, staff: 650, external: 1000 },
      modes: ["menu"],
    });
    expect(await restaurant(t, "aristide")).toEqual(before);
  });

  it("copies the new prices into the days opened afterwards, and leaves the days already open", async () => {
    vi.useFakeTimers({ now: Date.parse("2026-10-05T07:30:00.000Z") });
    try {
      const { t, admin } = await withRestaurants();
      const day = { restaurant: "pedagogique", menu: "Menu", theme: "", note: "", capacity: 10 };
      await admin.as.mutation(api.services.openMenu, { ...day, date: "2026-10-06" });
      await admin.as.mutation(api.admin.updateRestaurant, PEDAGOGIQUE_CHANGE);
      await admin.as.mutation(api.services.openMenu, { ...day, date: "2026-10-07" });
      const pricesOn = async (date: string) =>
        menuDetail(await t.query(api.services.get, { restaurant: "pedagogique", date })).prices;
      expect(await pricesOn("2026-10-06")).toEqual({ student: 495, staff: 610, external: 990 });
      expect(await pricesOn("2026-10-07")).toEqual({ student: 500, staff: 650, external: 1000 });
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ["an unknown restaurant", { slug: "ailleurs" }, "restaurantNotFound"],
    ["an empty name", { name: "   " }, "nameRequired"],
    ["a name of 61 characters", { name: "n".repeat(61) }, "nameTooLong"],
    ["a description of 301 characters", { description: "d".repeat(301) }, "descriptionTooLong"],
    [
      "a negative price",
      { defaultPrices: { student: -1, staff: 650, external: 1000 } },
      "invalidPrices",
    ],
    [
      "a price above 1 000 €",
      { defaultPrices: { student: 500, staff: 100_001, external: 1000 } },
      "invalidPrices",
    ],
    [
      "a fraction of a cent",
      { defaultPrices: { student: 500, staff: 650, external: 999.5 } },
      "invalidPrices",
    ],
  ])("refuses %s and changes nothing", async (_, change, code) => {
    const { t, admin } = await withRestaurants();
    const before = await t.query(api.restaurants.list, {});
    expect(
      await outcome(
        admin.as.mutation(api.admin.updateRestaurant, { ...PEDAGOGIQUE_CHANGE, ...change }),
      ),
    ).toBe(code);
    expect(await t.query(api.restaurants.list, {})).toEqual(before);
  });

  it("accepts a free menu and the longest texts", async () => {
    const { t, admin } = await withRestaurants();
    await admin.as.mutation(api.admin.updateRestaurant, {
      ...PEDAGOGIQUE_CHANGE,
      name: "n".repeat(60),
      description: "d".repeat(300),
      defaultPrices: { student: 0, staff: 0, external: 100_000 },
    });
    expect(await restaurant(t, "pedagogique")).toMatchObject({
      name: "n".repeat(60),
      defaultPrices: { student: 0, staff: 0, external: 100_000 },
    });
  });
});
