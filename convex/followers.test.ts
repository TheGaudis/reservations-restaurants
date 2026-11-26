import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { backend, openMenuDay, signedIn, type Backend } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const DAY = { restaurant: "pedagogique", date: "2026-10-08" };
const PRICES = { student: 495, staff: 610, external: 990 };
const OFFER = { menu: "Velouté, volaille, tarte", theme: "", note: "", capacity: 30 };

const codeOf = (error: unknown) =>
  error instanceof ConvexError ? String(error.data.code) : "thrown";

async function outcome(run: Promise<unknown>): Promise<string> {
  try {
    await run;
    return "allowed";
  } catch (error) {
    return codeOf(error);
  }
}

/** Both restaurants, Florian (staff) who created a menu draft on 8 October, and Zoé, his colleague (admin). */
async function draftOfFlorian() {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const florian = await signedIn(t, "staff", "Florian Durand");
  const zoe = await signedIn(t, "admin", "Zoé Petit");
  const serviceId = await florian.as.mutation(api.services.createDraft, { ...DAY, mode: "menu" });
  return { t, florian, zoe, serviceId };
}

async function followersOf(t: Backend, serviceId: Id<"services">) {
  return await t.run(async (ctx) => (await ctx.db.get("services", serviceId))?.followers);
}

async function staffView(as: Awaited<ReturnType<typeof signedIn>>["as"]) {
  const view = await as.query(api.services.forStaff, DAY);
  if (view === null) throw new Error("The day is missing");
  return view;
}

describe("services.createDraft", () => {
  it("records the caller as the opener and as the first follower", async () => {
    const { t, florian, serviceId } = await draftOfFlorian();
    const row = await t.run((ctx) => ctx.db.get("services", serviceId));
    expect(row?.openedBy).toBe(florian.userId);
    expect(row?.followers).toStrictEqual([florian.userId]);
  });
});

describe("services.forStaff, who opened and follows a day", () => {
  it("names the opener and the followers, and says whether the caller follows", async () => {
    const { florian, zoe } = await draftOfFlorian();
    expect(await staffView(florian.as)).toMatchObject({
      openerName: "Florian Durand",
      followers: [{ id: florian.userId, name: "Florian Durand" }],
      following: true,
    });
    expect(await staffView(zoe.as)).toMatchObject({
      openerName: "Florian Durand",
      following: false,
    });
  });

  it("lists the followers by name", async () => {
    const { florian, zoe, serviceId, t } = await draftOfFlorian();
    const alex = await signedIn(t, "staff", "Alex Bernard");
    await florian.as.mutation(api.services.follow, { serviceId, accountId: zoe.userId });
    await florian.as.mutation(api.services.follow, { serviceId, accountId: alex.userId });
    const view = await staffView(zoe.as);
    expect(view.followers.map((follower) => follower.name)).toStrictEqual([
      "Alex Bernard",
      "Florian Durand",
      "Zoé Petit",
    ]);
    expect(view.following).toBe(true);
  });

  it("leaves out a follower removed since or no longer staff, and an opener removed since", async () => {
    const { t, florian, zoe, serviceId } = await draftOfFlorian();
    await florian.as.mutation(api.services.follow, { serviceId, accountId: zoe.userId });
    await t.run(async (ctx) => {
      await ctx.db.patch("users", zoe.userId, { role: "user" });
      await ctx.db.delete("users", florian.userId);
    });
    const alex = await signedIn(t, "staff", "Alex Bernard");
    expect(await staffView(alex.as)).toMatchObject({
      openerName: null,
      followers: [],
      following: false,
    });
  });

  it("names a colleague without a name yet by their address", async () => {
    const { t, florian, zoe, serviceId } = await draftOfFlorian();
    await florian.as.mutation(api.services.follow, { serviceId, accountId: zoe.userId });
    await t.run((ctx) => ctx.db.patch("users", florian.userId, { name: "" }));
    expect(await staffView(zoe.as)).toMatchObject({
      openerName: "staff.florian.durand@lycee.example",
      followers: [
        { id: florian.userId, name: "staff.florian.durand@lycee.example" },
        { id: zoe.userId, name: "Zoé Petit" },
      ],
    });
  });

  it("reads a day without opener or followers, as the older rows and the seed write them", async () => {
    const { t, florian, serviceId } = await draftOfFlorian();
    await t.run((ctx) =>
      ctx.db.patch("services", serviceId, { openedBy: undefined, followers: undefined }),
    );
    expect(await staffView(florian.as)).toMatchObject({
      openerName: null,
      followers: [],
      following: false,
    });
  });
});

describe("services.staffList, who opened and follows each day", () => {
  it("gives each day its opener's name and whether the caller follows it", async () => {
    const { t, florian, zoe } = await draftOfFlorian();
    await zoe.as.mutation(api.services.createDraft, {
      restaurant: "aristide",
      date: "2026-10-09",
      mode: "items",
    });
    // A day written by the seed, or before openers were recorded.
    await t.run(async (ctx) => {
      const restaurant = await ctx.db.query("restaurants").first();
      if (restaurant === null) throw new Error("missing restaurant");
      await ctx.db.insert("services", {
        restaurantId: restaurant._id,
        date: "2026-10-10",
        theme: "",
        note: "",
        closesAt: Date.parse("2026-10-10T08:00:00.000Z"),
        status: "open",
        detail: { mode: "menu", menu: "Velouté", capacity: 30, prices: PRICES },
      });
    });
    const days = await florian.as.query(api.services.staffList, { from: "2026-10-08" });
    expect(
      days.map(({ restaurant, date, openerName, following }) => ({
        restaurant,
        date,
        openerName,
        following,
      })),
    ).toStrictEqual([
      {
        restaurant: "pedagogique",
        date: "2026-10-08",
        openerName: "Florian Durand",
        following: true,
      },
      { restaurant: "aristide", date: "2026-10-09", openerName: "Zoé Petit", following: false },
      { restaurant: expect.any(String), date: "2026-10-10", openerName: null, following: false },
    ]);
  });
});

describe("services.follow and services.unfollow", () => {
  it("lets any staff member follow and unfollow for themself", async () => {
    const { t, florian, zoe, serviceId } = await draftOfFlorian();
    await zoe.as.mutation(api.services.follow, { serviceId, accountId: zoe.userId });
    expect(await followersOf(t, serviceId)).toStrictEqual([florian.userId, zoe.userId]);
    await florian.as.mutation(api.services.unfollow, { serviceId, accountId: florian.userId });
    expect(await followersOf(t, serviceId)).toStrictEqual([zoe.userId]);
  });

  it("lets a staff member add and remove a colleague", async () => {
    const { t, florian, zoe, serviceId } = await draftOfFlorian();
    await florian.as.mutation(api.services.follow, { serviceId, accountId: zoe.userId });
    expect(await followersOf(t, serviceId)).toStrictEqual([florian.userId, zoe.userId]);
    await zoe.as.mutation(api.services.unfollow, { serviceId, accountId: florian.userId });
    expect(await followersOf(t, serviceId)).toStrictEqual([zoe.userId]);
  });

  it("does nothing when adding a follower twice or removing someone who does not follow", async () => {
    const { t, florian, zoe, serviceId } = await draftOfFlorian();
    await florian.as.mutation(api.services.follow, { serviceId, accountId: florian.userId });
    await florian.as.mutation(api.services.unfollow, { serviceId, accountId: zoe.userId });
    expect(await followersOf(t, serviceId)).toStrictEqual([florian.userId]);
  });

  it("starts the list on a day that has none", async () => {
    const { t, florian, zoe, serviceId } = await draftOfFlorian();
    await t.run((ctx) => ctx.db.patch("services", serviceId, { followers: undefined }));
    await zoe.as.mutation(api.services.unfollow, { serviceId, accountId: florian.userId });
    // The field stays absent; `t.run` answers it as `null`.
    expect(await followersOf(t, serviceId)).toBeNull();
    await zoe.as.mutation(api.services.follow, { serviceId, accountId: zoe.userId });
    expect(await followersOf(t, serviceId)).toStrictEqual([zoe.userId]);
  });

  it("refuses to add an account that is not staff, or that does not exist or is not confirmed", async () => {
    const { t, florian, serviceId } = await draftOfFlorian();
    const user = await signedIn(t, "user", "Bruno Leroy");
    const unconfirmed = await t.run((ctx) =>
      ctx.db.insert("users", { name: "", email: "", role: "staff" }),
    );
    const removed = await t.run(async (ctx) => {
      const id = await ctx.db.insert("users", {
        name: "X",
        email: "x@lycee.example",
        role: "staff",
      });
      await ctx.db.delete("users", id);
      return id;
    });
    const follow = (accountId: Id<"users">) =>
      outcome(florian.as.mutation(api.services.follow, { serviceId, accountId }));
    expect(await follow(user.userId)).toBe("notStaff");
    expect(await follow(unconfirmed)).toBe("accountNotFound");
    expect(await follow(removed)).toBe("accountNotFound");
    expect(await followersOf(t, serviceId)).toStrictEqual([florian.userId]);
  });

  it("removes a follower who is no longer staff", async () => {
    const { t, florian, zoe, serviceId } = await draftOfFlorian();
    await florian.as.mutation(api.services.follow, { serviceId, accountId: zoe.userId });
    await t.run((ctx) => ctx.db.patch("users", zoe.userId, { role: "user" }));
    await florian.as.mutation(api.services.unfollow, { serviceId, accountId: zoe.userId });
    expect(await followersOf(t, serviceId)).toStrictEqual([florian.userId]);
  });

  it("works on an open day, a cancelled one and a past one", async () => {
    const { t, florian, zoe, serviceId } = await draftOfFlorian();
    const open = await openMenuDay(florian.as, {
      ...OFFER,
      restaurant: "aristide",
      date: "2026-10-08",
    });
    const cancelled = await openMenuDay(florian.as, { ...OFFER, ...DAY, date: "2026-10-09" });
    await florian.as.mutation(api.services.cancel, { serviceId: cancelled });
    await t.run((ctx) => ctx.db.patch("services", serviceId, { date: "2026-10-01" }));
    for (const day of [open, cancelled, serviceId]) {
      await zoe.as.mutation(api.services.follow, { serviceId: day, accountId: zoe.userId });
      expect(await followersOf(t, day)).toContain(zoe.userId);
      await zoe.as.mutation(api.services.unfollow, { serviceId: day, accountId: florian.userId });
      expect(await followersOf(t, day)).not.toContain(florian.userId);
    }
  });

  it("refuses a day that does not exist", async () => {
    const { t, florian, serviceId } = await draftOfFlorian();
    await florian.as.mutation(api.services.discardDraft, { serviceId });
    const args = { serviceId, accountId: florian.userId };
    expect(await outcome(florian.as.mutation(api.services.follow, args))).toBe("serviceNotFound");
    expect(await outcome(florian.as.mutation(api.services.unfollow, args))).toBe("serviceNotFound");
    expect(await t.run((ctx) => ctx.db.get("services", serviceId))).toBeNull();
  });
});

describe("what publishing, discarding and cancelling leave", () => {
  it("keeps the opener and the followers through publish, unpublish and cancel", async () => {
    const { t, florian, zoe } = await draftOfFlorian();
    const serviceId = await openMenuDay(zoe.as, { ...OFFER, ...DAY, date: "2026-10-09" });
    await florian.as.mutation(api.services.follow, { serviceId, accountId: florian.userId });
    const before = await t.run((ctx) => ctx.db.get("services", serviceId));
    await zoe.as.mutation(api.services.unpublish, { serviceId });
    await zoe.as.mutation(api.services.publish, { serviceId });
    await zoe.as.mutation(api.services.cancel, { serviceId });
    const after = await t.run((ctx) => ctx.db.get("services", serviceId));
    expect(after?.openedBy).toBe(zoe.userId);
    expect(after?.followers).toStrictEqual(before?.followers);
    expect(after?.followers).toStrictEqual([zoe.userId, florian.userId]);
  });
});

describe("services.staffAccounts", () => {
  it("lists the confirmed staff and admin accounts with a name, by name, with their address", async () => {
    const { t, florian, zoe } = await draftOfFlorian();
    await signedIn(t, "user", "Bruno Leroy");
    await t.run((ctx) => ctx.db.insert("users", { name: "", email: "", role: "staff" }));
    await t.run((ctx) =>
      ctx.db.insert("users", { name: "", email: "sans.nom@lycee.example", role: "staff" }),
    );
    const namesake = await signedIn(t, "admin", "Florian Durand");
    expect(await zoe.as.query(api.services.staffAccounts, {})).toStrictEqual([
      { id: namesake.userId, name: "Florian Durand", email: "admin.florian.durand@lycee.example" },
      { id: florian.userId, name: "Florian Durand", email: "staff.florian.durand@lycee.example" },
      { id: zoe.userId, name: "Zoé Petit", email: "admin.zoé.petit@lycee.example" },
    ]);
  });
});

describe("access", () => {
  it("refuses a visitor and a user on every function of following", async () => {
    const { t, florian, serviceId } = await draftOfFlorian();
    const user = await signedIn(t, "user", "Bruno Leroy");
    const args = { serviceId, accountId: florian.userId };
    for (const [as, expected] of [
      [t, "unauthenticated"],
      [user.as, "forbidden"],
    ] as const) {
      expect(await outcome(as.mutation(api.services.follow, args))).toBe(expected);
      expect(await outcome(as.mutation(api.services.unfollow, args))).toBe(expected);
      expect(await outcome(as.query(api.services.staffAccounts, {}))).toBe(expected);
    }
    expect(await followersOf(t, serviceId)).toStrictEqual([florian.userId]);
  });
});

/** Every key of `value`, at any depth. */
function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]);
}

const STAFF_ONLY = ["openedBy", "openerName", "followers", "following"];

describe("public and user answers", () => {
  it("carry neither the opener nor the followers of a day", async () => {
    const { t, florian, zoe } = await draftOfFlorian();
    const serviceId = await openMenuDay(florian.as, { ...OFFER, ...DAY, date: "2026-10-09" });
    await florian.as.mutation(api.services.follow, { serviceId, accountId: zoe.userId });
    const user = await signedIn(t, "user", "Bruno Leroy");
    await user.as.mutation(api.bookings.book, {
      serviceId,
      guests: { students: 1, staff: 0, externals: 0 },
      observation: "",
    });
    for (const as of [t, user.as, zoe.as]) {
      const answers = [
        await as.query(api.services.list, { from: "2026-10-01" }),
        await as.query(api.services.get, { ...DAY, date: "2026-10-09" }),
      ];
      for (const key of STAFF_ONLY) expect(keysOf(answers)).not.toContain(key);
    }
    const mine = await user.as.query(api.bookings.mine, {});
    expect(mine).toHaveLength(1);
    for (const key of STAFF_ONLY) expect(keysOf(mine)).not.toContain(key);
  });
});
