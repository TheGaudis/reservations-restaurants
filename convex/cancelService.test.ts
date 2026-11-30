import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { backend, signedIn, openMenuDay } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris. The service below is on Tuesday 6.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const DAY = { restaurant: "pedagogique", date: "2026-10-06" };
const TWO_STUDENTS = { students: 2, staff: 0, externals: 0 };

/** A service of 10 seats on 6 October with two active bookings of two seats and one cancelled. */
async function withBookings() {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const serviceId = await openMenuDay(staff.as, {
    ...DAY,
    menu: "Velouté, volaille, tarte",
    theme: "",
    note: "",
    capacity: 10,
  });
  const camille = await signedIn(t, "user", "Camille Martin");
  await camille.as.mutation(api.bookings.book, {
    session: null,
    serviceId,
    guests: TWO_STUDENTS,
    observation: "",
  });
  const sacha = await signedIn(t, "user", "Sacha Blanc");
  await sacha.as.mutation(api.bookings.book, {
    session: null,
    serviceId,
    guests: TWO_STUDENTS,
    observation: "",
  });
  await sacha.as.mutation(api.bookings.cancel, { session: null, serviceId });
  await staff.as.mutation(api.staffBookings.add, {
    session: null,
    serviceId,
    for: { name: "Zoé Petit", className: "" },
    guests: TWO_STUDENTS,
    observation: "",
  });
  return { t, staff, camille, serviceId };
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

describe("services.cancel", () => {
  it.each([
    ["anonymous", "unauthenticated"],
    ["user", "forbidden"],
    ["staff", "allowed"],
    ["admin", "allowed"],
  ] as const)("for %s: %s", async (who, expected) => {
    const { t, serviceId } = await withBookings();
    const caller = who === "anonymous" ? t : (await signedIn(t, who, "Dominique Equipe")).as;
    expect(await outcome(caller.mutation(api.services.cancel, { serviceId }))).toBe(expected);
  });

  it("cancels the service and its active bookings in one go, deletes nothing, and counts them", async () => {
    const { t, staff, serviceId } = await withBookings();
    expect(await staff.as.mutation(api.services.cancel, { serviceId })).toBe(2);
    const { service, bookings } = await t.run(async (ctx) => ({
      service: await ctx.db.get("services", serviceId),
      bookings: await ctx.db
        .query("bookings")
        .withIndex("by_service", (q) => q.eq("serviceId", serviceId))
        .collect(),
    }));
    expect(service?.status).toBe("cancelled");
    expect(bookings.map((booking) => booking.status)).toStrictEqual([
      "cancelled",
      "cancelled",
      "cancelled",
    ]);
    expect(await t.query(api.services.get, DAY)).toMatchObject({
      status: "cancelled",
      detail: { seatsBooked: 0 },
    });
    expect(await staff.as.query(api.services.forStaff, DAY)).toMatchObject({
      status: "cancelled",
      totals: { bookings: 0, seats: 0 },
    });
  });

  it("leaves the person's booking cancelled in their list, and takes no new one", async () => {
    const { staff, camille, serviceId } = await withBookings();
    await staff.as.mutation(api.services.cancel, { serviceId });
    expect(await camille.as.query(api.bookings.mine, {})).toMatchObject([
      { status: "cancelled", service: { id: serviceId, status: "cancelled" } },
    ]);
    await expect(
      camille.as.mutation(api.bookings.book, {
        session: null,
        serviceId,
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "serviceCancelled" } });
    await expect(
      staff.as.mutation(api.staffBookings.add, {
        session: null,
        serviceId,
        for: { name: "Noa Leroy", className: "" },
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "serviceCancelled" } });
  });

  it("refuses a service already cancelled", async () => {
    const { staff, serviceId } = await withBookings();
    await staff.as.mutation(api.services.cancel, { serviceId });
    await expect(staff.as.mutation(api.services.cancel, { serviceId })).rejects.toMatchObject({
      data: { code: "serviceCancelled" },
    });
  });

  it("refuses a past day", async () => {
    const { t, staff, serviceId } = await withBookings();
    vi.setSystemTime(Date.parse("2026-10-07T07:30:00.000Z"));
    await expect(staff.as.mutation(api.services.cancel, { serviceId })).rejects.toMatchObject({
      data: { code: "pastDate" },
    });
    expect(await t.query(api.services.get, DAY)).toMatchObject({ status: "open" });
  });
});
