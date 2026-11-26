import { ConvexError } from "convex/values";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { backend, menuView, signedIn, type Backend } from "./test.setup.ts";

afterEach(() => {
  vi.unstubAllEnvs();
});

const PRICES = { student: 495, staff: 610, external: 990 };
const DAY = { restaurant: "pedagogique", date: "2026-10-06" };

interface BookingSeed {
  name: string;
  className?: string;
  guests: { students: number; staff: number; externals: number };
  observation?: string;
  status?: "active" | "cancelled";
}

/** The Restaurant Pédagogique open on 6 October 2026 with 30 seats, and `bookings` on it, each by its own account. */
async function serviceWith(t: Backend, bookings: BookingSeed[]) {
  await t.mutation(internal.seed.restaurants);
  return await t.run(async (ctx) => {
    const restaurant = await ctx.db
      .query("restaurants")
      .withIndex("by_slug", (q) => q.eq("slug", "pedagogique"))
      .unique();
    if (restaurant === null) throw new Error("missing restaurant");
    const serviceId = await ctx.db.insert("services", {
      restaurantId: restaurant._id,
      date: DAY.date,
      theme: "Automne",
      note: "Service à 12 h",
      closesAt: Date.parse("2026-10-06T08:00:00.000Z"),
      status: "open",
      detail: { mode: "menu", menu: "Velouté, volaille, tarte", capacity: 30, prices: PRICES },
    });
    const userIds: Id<"users">[] = [];
    for (const booking of bookings) {
      const userId = await ctx.db.insert("users", {
        name: booking.name,
        email: `${booking.name.toLowerCase().replaceAll(" ", ".")}@lycee.example`,
        role: "user",
        ...(booking.className === undefined ? {} : { className: booking.className }),
      });
      userIds.push(userId);
      const { students, staff, externals } = booking.guests;
      await ctx.db.insert("bookings", {
        serviceId,
        userId,
        observation: booking.observation ?? "",
        status: booking.status ?? "active",
        detail: { mode: "menu", seats: students + staff + externals, guests: booking.guests },
        total: students * PRICES.student + staff * PRICES.staff + externals * PRICES.external,
      });
    }
    return { serviceId, userIds };
  });
}

async function outcome(run: Promise<unknown>): Promise<string> {
  try {
    await run;
    return "allowed";
  } catch (error) {
    if (error instanceof ConvexError) return String(error.data.code);
    throw error;
  }
}

describe("services.forStaff", () => {
  it("refuses an anonymous caller", async () => {
    const t = backend();
    await serviceWith(t, []);
    expect(await outcome(t.query(api.services.forStaff, DAY))).toBe("unauthenticated");
  });

  it.each([
    ["user", "forbidden"],
    ["staff", "allowed"],
    ["admin", "allowed"],
  ] as const)("with a %s account: %s", async (role, expected) => {
    const t = backend();
    await serviceWith(t, []);
    const { as } = await signedIn(t, role, "Dominique Equipe");
    expect(await outcome(as.query(api.services.forStaff, DAY))).toBe(expected);
  });

  it("lists every booking by name, with the name and class of its account, and sums the active ones", async () => {
    const t = backend();
    const { serviceId } = await serviceWith(t, [
      {
        name: "Zoé Petit",
        className: "1 CAP",
        guests: { students: 1, staff: 0, externals: 2 },
        observation: "Sans gluten",
      },
      { name: "Alex Durand", guests: { students: 0, staff: 2, externals: 0 } },
      {
        name: "Bruno Leroy",
        className: "2 MHR",
        guests: { students: 4, staff: 0, externals: 0 },
        observation: "Table près de la fenêtre",
        status: "cancelled",
      },
      {
        name: "Émile Roux",
        className: "2 MHR",
        guests: { students: 3, staff: 0, externals: 0 },
        observation: "Allergie aux noix",
      },
    ]);
    const { as } = await signedIn(t, "staff", "Dominique Equipe");
    const view = await as.query(api.services.forStaff, DAY);
    expect(view).toMatchObject({
      id: serviceId,
      restaurant: "pedagogique",
      date: DAY.date,
      theme: "Automne",
      note: "Service à 12 h",
      status: "open",
      detail: { mode: "menu", menu: "Velouté, volaille, tarte", capacity: 30, prices: PRICES },
      totals: {
        bookings: 3,
        seats: 8,
        guests: { students: 4, staff: 2, externals: 2 },
        observations: 2,
      },
    });
    expect(
      menuView(view).bookings.map(({ name, className, status, seats, observation }) => [
        name,
        className,
        status,
        seats,
        observation,
      ]),
    ).toStrictEqual([
      ["Alex Durand", null, "active", 2, ""],
      ["Bruno Leroy", "2 MHR", "cancelled", 4, "Table près de la fenêtre"],
      ["Émile Roux", "2 MHR", "active", 3, "Allergie aux noix"],
      ["Zoé Petit", "1 CAP", "active", 3, "Sans gluten"],
    ]);
    expect(view?.bookings[3]).toMatchObject({
      guests: { students: 1, staff: 0, externals: 2 },
      total: 495 + 2 * 990,
    });
  });

  it("shows the name the account has now, and none for an account removed since", async () => {
    const t = backend();
    const { userIds } = await serviceWith(t, [
      { name: "Camille Martin", guests: { students: 1, staff: 0, externals: 0 } },
      { name: "Sacha Blanc", guests: { students: 1, staff: 0, externals: 0 } },
    ]);
    const [renamed, removed] = userIds;
    if (renamed === undefined || removed === undefined) throw new Error("missing users");
    await t.run(async (ctx) => {
      await ctx.db.patch("users", renamed, { name: "Camille Martin-Roux", className: "BTS 1" });
      await ctx.db.delete("users", removed);
    });
    const { as } = await signedIn(t, "admin", "Dominique Equipe");
    const view = await as.query(api.services.forStaff, DAY);
    expect(view?.bookings.map(({ name, className }) => [name, className])).toStrictEqual([
      [null, null],
      ["Camille Martin-Roux", "BTS 1"],
    ]);
  });

  it.each([
    ["an unknown restaurant", { restaurant: "nowhere", date: DAY.date }],
    ["a day without service", { restaurant: "pedagogique", date: "2026-10-07" }],
  ])("is null for %s", async (_, args) => {
    const t = backend();
    await serviceWith(t, []);
    const { as } = await signedIn(t, "staff", "Dominique Equipe");
    expect(await as.query(api.services.forStaff, args)).toBeNull();
  });
});
