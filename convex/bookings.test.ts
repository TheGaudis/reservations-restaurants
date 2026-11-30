import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { backend, menuDetail, signedIn, type Backend, openMenuDay } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris. The service below closes on Tuesday 6 at 10:00.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");
const CLOSES_AT = Date.parse("2026-10-06T08:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const TWO_STUDENTS = { students: 2, staff: 0, externals: 0 };

/** Both restaurants and a menu service of `capacity` seats at the Restaurant Pédagogique on 6 October. */
async function withService(capacity = 10) {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const serviceId = await openMenuDay(staff.as, {
    restaurant: "pedagogique",
    date: "2026-10-06",
    menu: "Velouté, volaille, tarte",
    theme: "",
    note: "",
    capacity,
  });
  return { t, staff, serviceId };
}

/** Seats taken on the service of `withService`, as anyone reads them. */
async function seatsBooked(t: Backend, _serviceId: Id<"services">): Promise<number> {
  const service = await t.query(api.services.get, {
    restaurant: "pedagogique",
    date: "2026-10-06",
  });
  if (service === null) throw new Error("no service");
  return menuDetail(service).seatsBooked;
}

function bookings(t: Backend, serviceId: Id<"services">) {
  return t.run((ctx) =>
    ctx.db
      .query("bookings")
      .withIndex("by_service", (q) => q.eq("serviceId", serviceId))
      .collect(),
  );
}

describe("bookings.book", () => {
  it("writes the booking under the caller's profile, with the total at the service's prices", async () => {
    const { t, serviceId } = await withService();
    const camille = await signedIn(t, "user", "Camille Martin");
    await camille.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: { students: 2, staff: 1, externals: 1 },
      observation: "  Une allergie aux noix ",
    });
    expect(await bookings(t, serviceId)).toMatchObject([
      {
        userId: camille.userId,
        observation: "Une allergie aux noix",
        status: "active",
        detail: { mode: "menu", seats: 4, guests: { students: 2, staff: 1, externals: 1 } },
        total: 2 * 495 + 610 + 990,
      },
    ]);
    expect(await seatsBooked(t, serviceId)).toBe(4);
  });

  it("fills the service exactly, then refuses one more seat and says how many are left", async () => {
    const { t, serviceId } = await withService(5);
    const first = await signedIn(t, "user", "Camille Martin");
    const second = await signedIn(t, "user", "Sacha Petit");
    const third = await signedIn(t, "user", "Noa Leroy");
    await first.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: { students: 3, staff: 0, externals: 0 },
      observation: "",
    });
    await expect(
      second.as.mutation(api.bookings.book, {
        session: null,
        serviceId,
        guests: { students: 3, staff: 0, externals: 0 },
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "full", remaining: 2 } });
    await third.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    expect(await seatsBooked(t, serviceId)).toBe(5);
    expect(await bookings(t, serviceId)).toHaveLength(2);
  });

  it("never exceeds the capacity when bookings arrive at the same time", async () => {
    const { t, serviceId } = await withService(5);
    const users = await Promise.all(
      ["Ana", "Bo", "Cy", "Di", "Eli", "Flo"].map((name) => signedIn(t, "user", name)),
    );
    const results = await Promise.allSettled(
      users.map(({ as }) =>
        as.mutation(api.bookings.book, {
          session: null,
          serviceId,
          guests: TWO_STUDENTS,
          observation: "",
        }),
      ),
    );
    const accepted = results.filter((result) => result.status === "fulfilled");
    expect(accepted).toHaveLength(2);
    expect(await seatsBooked(t, serviceId)).toBe(4);
    const active = (await bookings(t, serviceId)).filter((booking) => booking.status === "active");
    expect(active).toHaveLength(2);
  });

  it("keeps one booking when the same person sends two at the same time", async () => {
    const { t, serviceId } = await withService();
    const { as } = await signedIn(t, "user");
    const args = { serviceId, guests: TWO_STUDENTS, observation: "", session: null };
    const results = await Promise.allSettled([
      as.mutation(api.bookings.book, args),
      as.mutation(api.bookings.book, args),
    ]);
    expect(results.map((result) => result.status).toSorted()).toEqual(["fulfilled", "rejected"]);
    expect(await seatsBooked(t, serviceId)).toBe(2);
  });

  it("applies the capacity to staff too", async () => {
    const { t, staff, serviceId } = await withService(1);
    await expect(
      staff.as.mutation(api.bookings.book, {
        session: null,
        serviceId,
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "full", remaining: 1 } });
    expect(await seatsBooked(t, serviceId)).toBe(0);
  });

  it("allows one active booking per person and service", async () => {
    const { t, serviceId } = await withService();
    const { as } = await signedIn(t, "user");
    const args = { serviceId, guests: TWO_STUDENTS, observation: "", session: null };
    await as.mutation(api.bookings.book, args);
    await expect(as.mutation(api.bookings.book, args)).rejects.toMatchObject({
      data: { code: "alreadyBooked" },
    });
    expect(await seatsBooked(t, serviceId)).toBe(2);
    await as.mutation(api.bookings.cancel, { session: null, serviceId });
    await as.mutation(api.bookings.book, args);
    expect(await seatsBooked(t, serviceId)).toBe(2);
    expect(await bookings(t, serviceId)).toHaveLength(2);
  });

  it.each([
    ["nobody", { students: 0, staff: 0, externals: 0 }],
    ["a negative count", { students: 2, staff: -1, externals: 0 }],
    ["half a person", { students: 1.5, staff: 0, externals: 0 }],
  ])("refuses %s", async (_case, guests) => {
    const { t, serviceId } = await withService();
    const { as } = await signedIn(t, "user");
    await expect(
      as.mutation(api.bookings.book, { session: null, serviceId, guests, observation: "" }),
    ).rejects.toMatchObject({ data: { code: "invalidGuests" } });
    expect(await seatsBooked(t, serviceId)).toBe(0);
  });

  it("refuses an observation over 300 characters", async () => {
    const { t, serviceId } = await withService();
    const { as } = await signedIn(t, "user");
    await expect(
      as.mutation(api.bookings.book, {
        session: null,
        serviceId,
        guests: TWO_STUDENTS,
        observation: "a".repeat(301),
      }),
    ).rejects.toMatchObject({ data: { code: "observationTooLong" } });
  });

  it("refuses an account whose profile has no name yet", async () => {
    const { t, serviceId } = await withService();
    const { as } = await signedIn(t, "user", "");
    await expect(
      as.mutation(api.bookings.book, {
        session: null,
        serviceId,
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "profileIncomplete" } });
  });

  it("refuses a cancelled service", async () => {
    const { t, serviceId } = await withService();
    await t.run((ctx) => ctx.db.patch("services", serviceId, { status: "cancelled" }));
    const { as } = await signedIn(t, "user");
    await expect(
      as.mutation(api.bookings.book, {
        session: null,
        serviceId,
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "serviceCancelled" } });
  });

  it("refuses an anonymous caller", async () => {
    const { t, serviceId } = await withService();
    await expect(
      t.mutation(api.bookings.book, {
        session: null,
        serviceId,
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "unauthenticated" } });
    expect(await seatsBooked(t, serviceId)).toBe(0);
  });
});

describe("cutoff", () => {
  it.each([
    ["one millisecond before", CLOSES_AT - 1, "user", "allowed"],
    ["at the cutoff", CLOSES_AT, "user", "tooLate"],
    ["after the cutoff", CLOSES_AT + 3_600_000, "user", "tooLate"],
    ["after the cutoff", CLOSES_AT + 3_600_000, "staff", "allowed"],
    ["after the cutoff", CLOSES_AT + 3_600_000, "admin", "allowed"],
  ] as const)("booking %s as %s: %s", async (_case, now, role, expected) => {
    const { t, serviceId } = await withService();
    const { as } = await signedIn(t, role, "Camille Martin");
    vi.setSystemTime(now);
    const call = as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    const outcome = await call.then(
      () => "allowed",
      (error: { data?: { code?: string } }) => error.data?.code,
    );
    expect(outcome).toBe(expected);
  });

  it.each([
    ["update", "user", "tooLate"],
    ["cancel", "user", "tooLate"],
    ["update", "staff", "allowed"],
    ["cancel", "staff", "allowed"],
  ] as const)(
    "%s of one's own booking after the cutoff as %s: %s",
    async (action, role, expected) => {
      const { t, serviceId } = await withService();
      const { as } = await signedIn(t, role, "Camille Martin");
      await as.mutation(api.bookings.book, {
        session: null,
        serviceId,
        guests: TWO_STUDENTS,
        observation: "",
      });
      vi.setSystemTime(CLOSES_AT + 1);
      const call =
        action === "update"
          ? as.mutation(api.bookings.update, {
              session: null,
              serviceId,
              guests: { students: 1, staff: 0, externals: 0 },
              observation: "",
            })
          : as.mutation(api.bookings.cancel, { session: null, serviceId });
      const outcome = await call.then(
        () => "allowed",
        (error: { data?: { code?: string } }) => error.data?.code,
      );
      expect(outcome).toBe(expected);
      expect(await seatsBooked(t, serviceId)).toBe(
        expected === "tooLate" ? 2 : action === "update" ? 1 : 0,
      );
    },
  );
});

describe("bookings.update", () => {
  it("changes the people, the seats taken and the total", async () => {
    const { t, serviceId } = await withService(5);
    const { as } = await signedIn(t, "user");
    await as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    await as.mutation(api.bookings.update, {
      session: null,
      serviceId,
      guests: { students: 1, staff: 1, externals: 2 },
      observation: "Arrivée à 12 h 15",
    });
    expect(await bookings(t, serviceId)).toMatchObject([
      {
        observation: "Arrivée à 12 h 15",
        detail: { seats: 4, guests: { students: 1, staff: 1, externals: 2 } },
        total: 495 + 610 + 2 * 990,
      },
    ]);
    expect(await seatsBooked(t, serviceId)).toBe(4);
  });

  it("frees seats when the booking shrinks", async () => {
    const { t, serviceId } = await withService(5);
    const { as } = await signedIn(t, "user");
    await as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: { students: 4, staff: 0, externals: 0 },
      observation: "",
    });
    await as.mutation(api.bookings.update, {
      session: null,
      serviceId,
      guests: { students: 1, staff: 0, externals: 0 },
      observation: "",
    });
    expect(await seatsBooked(t, serviceId)).toBe(1);
  });

  it("refuses to grow beyond the capacity and leaves the booking as it was", async () => {
    const { t, serviceId } = await withService(5);
    const camille = await signedIn(t, "user", "Camille Martin");
    const sacha = await signedIn(t, "user", "Sacha Petit");
    await camille.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    await sacha.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    await expect(
      camille.as.mutation(api.bookings.update, {
        session: null,
        serviceId,
        guests: { students: 4, staff: 0, externals: 0 },
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "full", remaining: 1 } });
    expect(await seatsBooked(t, serviceId)).toBe(4);
    const mine = await camille.as.query(api.bookings.mine);
    expect(mine).toMatchObject([{ detail: { seats: 2 } }]);
  });

  it("refuses someone who has no booking on the service", async () => {
    const { t, serviceId } = await withService();
    const camille = await signedIn(t, "user", "Camille Martin");
    const sacha = await signedIn(t, "user", "Sacha Petit");
    await camille.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    await expect(
      sacha.as.mutation(api.bookings.update, {
        session: null,
        serviceId,
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "bookingNotFound" } });
    await expect(
      sacha.as.mutation(api.bookings.cancel, { session: null, serviceId }),
    ).rejects.toMatchObject({
      data: { code: "bookingNotFound" },
    });
    expect(await seatsBooked(t, serviceId)).toBe(2);
  });
});

describe("update and cancel, refused", () => {
  const CHANGE = { guests: { students: 1, staff: 0, externals: 0 }, observation: "" };

  it.each(["update", "cancel"] as const)("%s by an anonymous caller", async (action) => {
    const { t, serviceId } = await withService();
    const call =
      action === "update"
        ? t.mutation(api.bookings.update, { session: null, serviceId, ...CHANGE })
        : t.mutation(api.bookings.cancel, { session: null, serviceId });
    await expect(call).rejects.toMatchObject({ data: { code: "unauthenticated" } });
  });

  it.each(["update", "cancel"] as const)("%s on a cancelled service", async (action) => {
    const { t, serviceId } = await withService();
    const { as } = await signedIn(t, "user");
    await as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    await t.run((ctx) => ctx.db.patch("services", serviceId, { status: "cancelled" }));
    const call =
      action === "update"
        ? as.mutation(api.bookings.update, { session: null, serviceId, ...CHANGE })
        : as.mutation(api.bookings.cancel, { session: null, serviceId });
    await expect(call).rejects.toMatchObject({ data: { code: "serviceCancelled" } });
  });

  it("an update to nobody", async () => {
    const { t, serviceId } = await withService();
    const { as } = await signedIn(t, "user");
    await as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    await expect(
      as.mutation(api.bookings.update, {
        session: null,
        serviceId,
        guests: { students: 0, staff: 0, externals: 0 },
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "invalidGuests" } });
    expect(await seatsBooked(t, serviceId)).toBe(2);
  });
});

describe("bookings.cancel", () => {
  it("marks the booking cancelled, keeps it, and frees its seats", async () => {
    const { t, serviceId } = await withService();
    const { as } = await signedIn(t, "user");
    await as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    await as.mutation(api.bookings.cancel, { session: null, serviceId });
    expect(await bookings(t, serviceId)).toMatchObject([
      { status: "cancelled", detail: { seats: 2 } },
    ]);
    expect(await seatsBooked(t, serviceId)).toBe(0);
  });
});

describe("bookings.mine", () => {
  it("lists the caller's bookings with their service, and nobody else's", async () => {
    const { t, staff, serviceId } = await withService();
    const later = await openMenuDay(staff.as, {
      restaurant: "aristide",
      date: "2026-10-09",
      menu: "Blanquette",
      theme: "",
      note: "",
      capacity: 12,
    });
    const camille = await signedIn(t, "user", "Camille Martin");
    const sacha = await signedIn(t, "user", "Sacha Petit");
    await camille.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    await camille.as.mutation(api.bookings.book, {
      session: null,
      serviceId: later,
      guests: { students: 0, staff: 1, externals: 0 },
      observation: "",
    });
    await camille.as.mutation(api.bookings.cancel, { session: null, serviceId });
    await sacha.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });

    expect(await camille.as.query(api.bookings.mine)).toMatchObject([
      {
        status: "active",
        total: 610,
        detail: { mode: "menu", seats: 1 },
        service: {
          id: later,
          restaurant: "aristide",
          restaurantName: "Aristide",
          date: "2026-10-09",
        },
      },
      {
        status: "cancelled",
        total: 990,
        detail: { mode: "menu", seats: 2 },
        service: {
          id: serviceId,
          restaurant: "pedagogique",
          date: "2026-10-06",
          closesAt: CLOSES_AT,
        },
      },
    ]);
    expect(await sacha.as.query(api.bookings.mine)).toHaveLength(1);
  });

  it("refuses an anonymous caller", async () => {
    const { t } = await withService();
    await expect(t.query(api.bookings.mine)).rejects.toMatchObject({
      data: { code: "unauthenticated" },
    });
  });
});
