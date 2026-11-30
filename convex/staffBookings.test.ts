import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { backend, menuDetail, signedIn, type Backend, openMenuDay } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris. The service below closes on Tuesday 6 at 10:00.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");
const AFTER_CUTOFF = Date.parse("2026-10-06T09:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const TWO_STUDENTS = { students: 2, staff: 0, externals: 0 };
const DAY = { restaurant: "pedagogique", date: "2026-10-06" };

/** Both restaurants and a menu service of `capacity` seats at the Restaurant Pédagogique on 6 October. */
async function withService(capacity = 10) {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const serviceId = await openMenuDay(staff.as, {
    ...DAY,
    menu: "Velouté, volaille, tarte",
    theme: "",
    note: "",
    capacity,
  });
  return { t, staff, serviceId };
}

async function seatsBooked(t: Backend): Promise<number> {
  const service = await t.query(api.services.get, DAY);
  if (service === null) throw new Error("no service");
  return menuDetail(service).seatsBooked;
}

function bookingsOf(t: Backend, serviceId: Id<"services">) {
  return t.run((ctx) =>
    ctx.db
      .query("bookings")
      .withIndex("by_service", (q) => q.eq("serviceId", serviceId))
      .collect(),
  );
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

const typed = (name: string, className = "") => ({ name, className });

describe("access", () => {
  type Call = (
    as: Pick<Backend, "query" | "mutation">,
    serviceId: Id<"services">,
    bookingId: Id<"bookings">,
  ) => Promise<unknown>;
  /** Each staff function, called on a service with one booking typed by staff. */
  const calls: [string, Call][] = [
    [
      "add",
      (as, serviceId) =>
        as.mutation(api.staffBookings.add, {
          session: null,
          serviceId,
          for: typed("Ana Petit"),
          guests: TWO_STUDENTS,
          observation: "",
        }),
    ],
    [
      "update",
      (as, _, bookingId) =>
        as.mutation(api.staffBookings.update, { bookingId, guests: TWO_STUDENTS, observation: "" }),
    ],
    [
      "cancel",
      (as, _, bookingId) => as.mutation(api.staffBookings.cancel, { session: null, bookingId }),
    ],
    ["searchAccounts", (as) => as.query(api.staffBookings.searchAccounts, { text: "Flo" })],
  ];

  it.each(
    calls.flatMap(([name, call]) =>
      (
        [
          ["anonymous", "unauthenticated"],
          ["user", "forbidden"],
          ["staff", "allowed"],
          ["admin", "allowed"],
        ] as const
      ).map(([who, expected]) => [name, who, expected, call] as const),
    ),
  )("staffBookings.%s for %s: %s", async (_name, who, expected, call) => {
    const { t, staff, serviceId } = await withService();
    const bookingId = await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: typed("Zoé Petit"),
      guests: TWO_STUDENTS,
      observation: "",
    });
    const caller = who === "anonymous" ? t : (await signedIn(t, who, "Sacha Blanc")).as;
    expect(await outcome(call(caller, serviceId, bookingId))).toBe(expected);
  });
});

describe("staffBookings.add", () => {
  it("writes a booking under a typed name and class, without an account, at the service's prices", async () => {
    const { t, staff, serviceId } = await withService();
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: typed("  Zoé Petit ", " 1 CAP "),
      guests: { students: 1, staff: 1, externals: 2 },
      observation: " Sans gluten ",
    });
    const [booking] = await bookingsOf(t, serviceId);
    expect(booking).toMatchObject({
      name: "Zoé Petit",
      className: "1 CAP",
      observation: "Sans gluten",
      status: "active",
      detail: { mode: "menu", seats: 4, guests: { students: 1, staff: 1, externals: 2 } },
      total: 495 + 610 + 2 * 990,
    });
    expect(booking?.userId).toBeUndefined();
    expect(await seatsBooked(t)).toBe(4);
  });

  it("leaves out an empty class", async () => {
    const { t, staff, serviceId } = await withService();
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: typed("Zoé Petit", "  "),
      guests: TWO_STUDENTS,
      observation: "",
    });
    const [booking] = await bookingsOf(t, serviceId);
    expect(booking).not.toHaveProperty("className");
  });

  it("attaches a booking to an account without copying its name", async () => {
    const { t, staff, serviceId } = await withService();
    const camille = await signedIn(t, "user", "Camille Martin");
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: { account: camille.userId },
      guests: TWO_STUDENTS,
      observation: "",
    });
    const [booking] = await bookingsOf(t, serviceId);
    expect(booking).toMatchObject({ userId: camille.userId, total: 2 * 495 });
    expect(booking).not.toHaveProperty("name");
    expect(booking).not.toHaveProperty("className");
  });

  it("refuses an account and a typed name together", async () => {
    const { t, staff, serviceId } = await withService();
    const camille = await signedIn(t, "user", "Camille Martin");
    await expect(
      staff.as.mutation(api.staffBookings.add, {
        session: null,
        serviceId,
        // Outside the types, as a client could send it.
        for: JSON.parse(
          JSON.stringify({ account: camille.userId, name: "Zoé Petit", className: "" }),
        ),
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toThrow(/ArgumentValidationError|Validator error/u);
    expect(await bookingsOf(t, serviceId)).toHaveLength(0);
  });

  it("lets the account see, change and cancel the booking as its own", async () => {
    const { t, staff, serviceId } = await withService();
    const camille = await signedIn(t, "user", "Camille Martin");
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: { account: camille.userId },
      guests: TWO_STUDENTS,
      observation: "Table près de la fenêtre",
    });
    const mine = await camille.as.query(api.bookings.mine, {});
    expect(mine).toMatchObject([
      {
        status: "active",
        observation: "Table près de la fenêtre",
        detail: { seats: 2 },
        service: { id: serviceId, date: DAY.date },
      },
    ]);
    await expect(
      camille.as.mutation(api.bookings.book, {
        session: null,
        serviceId,
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "alreadyBooked" } });
    await camille.as.mutation(api.bookings.update, {
      session: null,
      serviceId,
      guests: { students: 3, staff: 0, externals: 0 },
      observation: "",
    });
    expect(await seatsBooked(t)).toBe(3);
    await camille.as.mutation(api.bookings.cancel, { session: null, serviceId });
    expect(await seatsBooked(t)).toBe(0);
  });

  it("keeps one active booking per account and service", async () => {
    const { t, staff, serviceId } = await withService();
    const camille = await signedIn(t, "user", "Camille Martin");
    await camille.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    await expect(
      staff.as.mutation(api.staffBookings.add, {
        session: null,
        serviceId,
        for: { account: camille.userId },
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "accountAlreadyBooked" } });
    // A typed name is not an account: the same name may come twice.
    for (let index = 0; index < 2; index += 1) {
      await staff.as.mutation(api.staffBookings.add, {
        session: null,
        serviceId,
        for: typed("Camille Martin"),
        guests: TWO_STUDENTS,
        observation: "",
      });
    }
    expect(await seatsBooked(t)).toBe(6);
  });

  it("books for oneself through the staff form too, once", async () => {
    const { staff, serviceId } = await withService();
    const args = {
      serviceId,
      for: { account: staff.userId },
      guests: TWO_STUDENTS,
      observation: "",
      session: null,
    };
    await staff.as.mutation(api.staffBookings.add, args);
    await expect(staff.as.mutation(api.staffBookings.add, args)).rejects.toMatchObject({
      data: { code: "accountAlreadyBooked" },
    });
  });

  it("books after the cutoff", async () => {
    const { t, staff, serviceId } = await withService();
    vi.setSystemTime(AFTER_CUTOFF);
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: typed("Zoé Petit"),
      guests: TWO_STUDENTS,
      observation: "",
    });
    expect(await seatsBooked(t)).toBe(2);
  });

  it("applies the capacity, and says how many seats are left", async () => {
    const { t, staff, serviceId } = await withService(3);
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: typed("Zoé Petit"),
      guests: TWO_STUDENTS,
      observation: "",
    });
    await expect(
      staff.as.mutation(api.staffBookings.add, {
        session: null,
        serviceId,
        for: typed("Noa Leroy"),
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "full", remaining: 1 } });
    expect(await seatsBooked(t)).toBe(2);
  });

  it("never exceeds the capacity when bookings by staff and users arrive at the same time", async () => {
    const { t, staff, serviceId } = await withService(5);
    const users = await Promise.all(["Ana", "Bo", "Cy"].map((name) => signedIn(t, "user", name)));
    const results = await Promise.allSettled([
      ...users.map(({ as }) =>
        as.mutation(api.bookings.book, {
          session: null,
          serviceId,
          guests: TWO_STUDENTS,
          observation: "",
        }),
      ),
      ...["Di", "Eli", "Flo"].map((name) =>
        staff.as.mutation(api.staffBookings.add, {
          session: null,
          serviceId,
          for: typed(name),
          guests: TWO_STUDENTS,
          observation: "",
        }),
      ),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(2);
    expect(await seatsBooked(t)).toBe(4);
  });

  it.each([
    ["no name", typed("   "), "nameRequired"],
    ["a name over 80 characters", typed("a".repeat(81)), "nameTooLong"],
    ["a class over 40 characters", typed("Zoé Petit", "a".repeat(41)), "classTooLong"],
  ])("refuses %s", async (_, person, code) => {
    const { t, staff, serviceId } = await withService();
    await expect(
      staff.as.mutation(api.staffBookings.add, {
        session: null,
        serviceId,
        for: person,
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code } });
    expect(await bookingsOf(t, serviceId)).toHaveLength(0);
  });

  it.each([
    ["a removed account", { name: "Camille Martin", email: "camille@lycee.example" }, true],
    ["an account never confirmed", { name: "Camille Martin", email: "" }, false],
    ["an account without a name", { name: "", email: "camille@lycee.example" }, false],
  ])("refuses %s", async (_, profile, remove) => {
    const { t, staff, serviceId } = await withService();
    const account = await t.run(async (ctx) => {
      const id = await ctx.db.insert("users", { ...profile, role: "user" });
      if (remove) await ctx.db.delete("users", id);
      return id;
    });
    await expect(
      staff.as.mutation(api.staffBookings.add, {
        session: null,
        serviceId,
        for: { account },
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "accountNotFound" } });
  });

  it("refuses a cancelled service", async () => {
    const { t, staff, serviceId } = await withService();
    await t.run((ctx) => ctx.db.patch("services", serviceId, { status: "cancelled" }));
    await expect(
      staff.as.mutation(api.staffBookings.add, {
        session: null,
        serviceId,
        for: typed("Zoé Petit"),
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "serviceCancelled" } });
  });

  it("refuses nobody", async () => {
    const { staff, serviceId } = await withService();
    await expect(
      staff.as.mutation(api.staffBookings.add, {
        session: null,
        serviceId,
        for: typed("Zoé Petit"),
        guests: { students: 0, staff: 0, externals: 0 },
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "invalidGuests" } });
  });
});

describe("staffBookings.update", () => {
  async function withBooking(capacity = 10) {
    const setup = await withService(capacity);
    const camille = await signedIn(setup.t, "user", "Camille Martin");
    const userBooking = await camille.as.mutation(api.bookings.book, {
      session: null,
      serviceId: setup.serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    const typedBooking = await setup.staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId: setup.serviceId,
      for: typed("Zoé Petit", "1 CAP"),
      guests: TWO_STUDENTS,
      observation: "",
    });
    return { ...setup, camille, userBooking, typedBooking };
  }

  it("changes anyone's booking after the cutoff, total recomputed", async () => {
    const { t, staff, userBooking } = await withBooking();
    vi.setSystemTime(AFTER_CUTOFF);
    await staff.as.mutation(api.staffBookings.update, {
      bookingId: userBooking,
      guests: { students: 1, staff: 0, externals: 1 },
      observation: " Arrive à 12 h 30 ",
    });
    const booking = await t.run((ctx) => ctx.db.get("bookings", userBooking));
    expect(booking).toMatchObject({
      observation: "Arrive à 12 h 30",
      detail: { seats: 2, guests: { students: 1, staff: 0, externals: 1 } },
      total: 495 + 990,
    });
  });

  it("corrects the typed name and class of a booking without an account", async () => {
    const { t, staff, typedBooking } = await withBooking();
    await staff.as.mutation(api.staffBookings.update, {
      bookingId: typedBooking,
      guests: TWO_STUDENTS,
      observation: "",
      typed: typed("Zoé Petit-Roux", ""),
    });
    const booking = await t.run((ctx) => ctx.db.get("bookings", typedBooking));
    expect(booking).toMatchObject({ name: "Zoé Petit-Roux" });
    expect(booking).not.toHaveProperty("className");
  });

  it("keeps the typed name when none is given", async () => {
    const { t, staff, typedBooking } = await withBooking();
    await staff.as.mutation(api.staffBookings.update, {
      bookingId: typedBooking,
      guests: { students: 3, staff: 0, externals: 0 },
      observation: "",
    });
    const booking = await t.run((ctx) => ctx.db.get("bookings", typedBooking));
    expect(booking).toMatchObject({ name: "Zoé Petit", className: "1 CAP", detail: { seats: 3 } });
  });

  it("refuses a typed name on a booking of an account", async () => {
    const { t, staff, userBooking } = await withBooking();
    await expect(
      staff.as.mutation(api.staffBookings.update, {
        bookingId: userBooking,
        guests: TWO_STUDENTS,
        observation: "",
        typed: typed("Quelqu'un d'autre"),
      }),
    ).rejects.toMatchObject({ data: { code: "identityFromAccount" } });
    const booking = await t.run((ctx) => ctx.db.get("bookings", userBooking));
    expect(booking).not.toHaveProperty("name");
  });

  it("counts the booking's own seats as free, and no more", async () => {
    const { t, staff, typedBooking } = await withBooking(6);
    await staff.as.mutation(api.staffBookings.update, {
      bookingId: typedBooking,
      guests: { students: 4, staff: 0, externals: 0 },
      observation: "",
    });
    await expect(
      staff.as.mutation(api.staffBookings.update, {
        bookingId: typedBooking,
        guests: { students: 5, staff: 0, externals: 0 },
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "full", remaining: 0 } });
    expect(await seatsBooked(t)).toBe(6);
  });

  it("refuses a cancelled booking", async () => {
    const { staff, typedBooking } = await withBooking();
    await staff.as.mutation(api.staffBookings.cancel, { session: null, bookingId: typedBooking });
    await expect(
      staff.as.mutation(api.staffBookings.update, {
        bookingId: typedBooking,
        guests: TWO_STUDENTS,
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "bookingNotFound" } });
  });
});

describe("staffBookings.cancel", () => {
  it("cancels anyone's booking after the cutoff and frees its seats; the booking stays", async () => {
    const { t, staff, serviceId } = await withService();
    const camille = await signedIn(t, "user", "Camille Martin");
    const bookingId = await camille.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: TWO_STUDENTS,
      observation: "",
    });
    vi.setSystemTime(AFTER_CUTOFF);
    await staff.as.mutation(api.staffBookings.cancel, { session: null, bookingId });
    expect(await seatsBooked(t)).toBe(0);
    expect(await bookingsOf(t, serviceId)).toMatchObject([{ status: "cancelled" }]);
    expect(await camille.as.query(api.bookings.mine, {})).toMatchObject([{ status: "cancelled" }]);
    await expect(
      staff.as.mutation(api.staffBookings.cancel, { session: null, bookingId }),
    ).rejects.toMatchObject({
      data: { code: "bookingNotFound" },
    });
  });
});

describe("staffBookings.searchAccounts", () => {
  async function withAccounts() {
    const { t, staff } = await withService();
    await t.run(async (ctx) => {
      for (const [name, email, className] of [
        ["Zoé Petit", "zoe.petit@lycee.example", "1 CAP"],
        ["Zacharie Blanc", "z.blanc@lycee.example", undefined],
        ["Noa Leroy", "noa@lycee.example", undefined],
        ["", "sans.nom@lycee.example", undefined],
        ["Zoé Jamais", "", undefined],
      ] as const) {
        await ctx.db.insert("users", {
          name,
          email,
          role: "user",
          ...(className === undefined ? {} : { className }),
        });
      }
    });
    return staff;
  }

  it("finds confirmed accounts with a name by part of the name, without accents, or of the address", async () => {
    const staff = await withAccounts();
    expect(await staff.as.query(api.staffBookings.searchAccounts, { text: " zoe " })).toStrictEqual(
      [
        {
          id: expect.any(String),
          name: "Zoé Petit",
          className: "1 CAP",
          email: "zoe.petit@lycee.example",
        },
      ],
    );
    const byAddress = await staff.as.query(api.staffBookings.searchAccounts, { text: "@lycee" });
    expect(byAddress.map((account) => account.name)).toStrictEqual([
      "Florian Durand",
      "Noa Leroy",
      "Zacharie Blanc",
      "Zoé Petit",
    ]);
    const nameless = await staff.as.query(api.staffBookings.searchAccounts, { text: "sans.nom" });
    expect(nameless).toStrictEqual([]);
  });

  it("answers nothing under two characters", async () => {
    const staff = await withAccounts();
    expect(await staff.as.query(api.staffBookings.searchAccounts, { text: "z" })).toStrictEqual([]);
  });
});

describe("services.forStaff with bookings typed by staff", () => {
  it("lists them under the typed name and class, without an account", async () => {
    const { t, staff, serviceId } = await withService();
    const camille = await signedIn(t, "user", "Camille Martin");
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: typed("Zoé Petit", "1 CAP"),
      guests: TWO_STUDENTS,
      observation: "",
    });
    await staff.as.mutation(api.staffBookings.add, {
      session: null,
      serviceId,
      for: { account: camille.userId },
      guests: TWO_STUDENTS,
      observation: "",
    });
    const view = await staff.as.query(api.services.forStaff, DAY);
    expect(
      view?.bookings.map(({ name, className, accountId }) => [name, className, accountId]),
    ).toStrictEqual([
      ["Camille Martin", "2 MHR", camille.userId],
      ["Zoé Petit", "1 CAP", null],
    ]);
    expect(view?.totals).toMatchObject({ bookings: 2, seats: 4 });
  });
});
