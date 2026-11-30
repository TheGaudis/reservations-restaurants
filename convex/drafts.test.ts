import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { DRAFTS_MAX } from "./services.ts";
import {
  backend,
  createDraft,
  itemsView,
  menuDetail,
  menuView,
  openMenuDay,
  signedIn,
  type Backend,
} from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const PEDAGOGIQUE = { restaurant: "pedagogique", date: "2026-10-08" };
const ARISTIDE = { restaurant: "aristide", date: "2026-10-08" };
const DEFAULT_PRICES = { student: 495, staff: 610, external: 990 };
const TEN_IN_PARIS = Date.parse("2026-10-08T08:00:00.000Z");
const LASAGNE = { name: "Lasagnes", price: 450, stock: 10, optionGroups: [] };
const ONE_SEAT = { students: 1, staff: 0, externals: 0 };

async function seeded() {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  return { t, staff };
}

async function menuDraft() {
  const { t, staff } = await seeded();
  const serviceId = await createDraft(staff.as, {
    ...PEDAGOGIQUE,
    mode: "menu",
  });
  return { t, staff, serviceId };
}

async function itemsDraft() {
  const { t, staff } = await seeded();
  const serviceId = await createDraft(staff.as, {
    ...ARISTIDE,
    mode: "items",
  });
  return { t, staff, serviceId };
}

/** What the edit form of a menu day sends, filled in. */
const FILLED = {
  menu: "Velouté, suprême de volaille, tarte fine",
  theme: "",
  note: "",
  capacity: 30,
  closesAt: TEN_IN_PARIS,
  prices: DEFAULT_PRICES,
};

const codeOf = (error: unknown) =>
  error instanceof ConvexError ? String(error.data.code) : "thrown";

async function statusOf(t: Backend, serviceId: Id<"services">) {
  return await t.run(async (ctx) => (await ctx.db.get("services", serviceId))?.status ?? null);
}

describe("services.createDrafts, one date", () => {
  it("creates a menu draft: empty menu, no seat, the restaurant's prices, closing at 10:00 in Paris", async () => {
    const { staff, serviceId } = await menuDraft();
    const view = menuView(await staff.as.query(api.services.forStaff, PEDAGOGIQUE));
    expect(view).toMatchObject({
      id: serviceId,
      status: "draft",
      theme: "",
      note: "",
      closesAt: TEN_IN_PARIS,
      detail: { mode: "menu", menu: "", capacity: 0, prices: DEFAULT_PRICES },
      missing: ["menu", "capacity"],
      bookings: [],
    });
  });

  it("starts with the seats of the restaurant's latest menu day", async () => {
    const { staff } = await seeded();
    const day = { restaurant: "aristide", menu: "Blanquette", theme: "", note: "" };
    await openMenuDay(staff.as, { ...day, date: "2026-10-07", capacity: 24 });
    await openMenuDay(staff.as, { ...day, date: "2026-10-06", capacity: 40 });
    await createDraft(staff.as, {
      ...ARISTIDE,
      date: "2026-10-09",
      mode: "items",
    });
    await createDraft(staff.as, {
      ...ARISTIDE,
      date: "2026-10-12",
      mode: "menu",
    });
    // The latest by date with seats: the takeaway day and the empty draft do not count.
    const serviceId = await createDraft(staff.as, {
      ...ARISTIDE,
      mode: "menu",
    });
    const view = menuView(await staff.as.query(api.services.forStaff, ARISTIDE));
    expect(view.id).toBe(serviceId);
    expect(view.detail.capacity).toBe(24);
    // The other restaurant never opened: no seat.
    await createDraft(staff.as, { ...PEDAGOGIQUE, mode: "menu" });
    const other = menuView(await staff.as.query(api.services.forStaff, PEDAGOGIQUE));
    expect(other.detail.capacity).toBe(0);
  });

  it("creates a takeaway draft without items", async () => {
    const { staff, serviceId } = await itemsDraft();
    const view = itemsView(await staff.as.query(api.services.forStaff, ARISTIDE));
    expect(view).toMatchObject({
      id: serviceId,
      status: "draft",
      closesAt: TEN_IN_PARIS,
      detail: { mode: "items", items: [] },
      missing: ["items"],
    });
  });

  it("keeps the prices it copied when the restaurant's defaults change", async () => {
    const { t, staff } = await menuDraft();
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
    const view = menuView(await staff.as.query(api.services.forStaff, PEDAGOGIQUE));
    expect(view.detail.prices).toEqual(DEFAULT_PRICES);
  });

  it("creates today", async () => {
    const { staff } = await seeded();
    await createDraft(staff.as, {
      ...PEDAGOGIQUE,
      date: "2026-10-05",
      mode: "menu",
    });
    const view = await staff.as.query(api.services.forStaff, {
      ...PEDAGOGIQUE,
      date: "2026-10-05",
    });
    expect(view?.status).toBe("draft");
  });

  it.each([
    ["an unknown restaurant", { restaurant: "nowhere" }, "restaurantNotFound"],
    ["a takeaway day at the restaurant pédagogique", { mode: "items" as const }, "modeNotAllowed"],
    ["no date at all", { dates: [] }, "noDate"],
  ])("refuses %s", async (_case, change, code) => {
    const { t, staff } = await seeded();
    const call = staff.as.mutation(api.services.createDrafts, {
      restaurant: "pedagogique",
      dates: ["2026-10-08"],
      mode: "menu",
      ...change,
    });
    await expect(call).rejects.toMatchObject({ data: { code } });
    expect(await t.run((ctx) => ctx.db.query("services").collect())).toEqual([]);
  });

  it.each([
    ["a date that is not a day", "2026-02-31", "invalidDate"],
    ["a date in another format", "08/10/2026", "invalidDate"],
    ["a day before today", "2026-10-04", "pastDate"],
  ])("refuses %s, naming it", async (_case, date, reason) => {
    const { t, staff } = await seeded();
    await expect(
      createDraft(staff.as, { ...PEDAGOGIQUE, date, mode: "menu" }),
    ).rejects.toMatchObject({ data: { code: "datesRefused", dates: [{ date, reason }] } });
    expect(await t.run((ctx) => ctx.db.query("services").collect())).toEqual([]);
  });

  it("refuses a second service for the same restaurant and day: a draft, an open day, a cancelled one", async () => {
    const { t, staff, serviceId } = await menuDraft();
    const again = () => createDraft(staff.as, { ...PEDAGOGIQUE, mode: "menu" });
    const taken = {
      code: "datesRefused",
      dates: [{ date: PEDAGOGIQUE.date, reason: "alreadyOpen" }],
    };
    await expect(again()).rejects.toMatchObject({ data: taken });
    for (const status of ["open", "cancelled"] as const) {
      await t.run((ctx) => ctx.db.patch("services", serviceId, { status }));
      await expect(again()).rejects.toMatchObject({ data: taken });
    }
  });

  it("lets the other restaurant create the same day", async () => {
    const { staff } = await menuDraft();
    await createDraft(staff.as, { ...ARISTIDE, mode: "items" });
    const days = await staff.as.query(api.services.staffList, { from: "2026-10-08" });
    expect(days.map((day) => [day.restaurant, day.status])).toEqual([
      ["aristide", "draft"],
      ["pedagogique", "draft"],
    ]);
  });

  it.each([
    ["an anonymous caller", null, "unauthenticated"],
    ["a user", "user", "forbidden"],
  ] as const)("refuses %s", async (_case, role, code) => {
    const { t } = await seeded();
    const caller = role === null ? t : (await signedIn(t, role, "Ana Petit")).as;
    await expect(createDraft(caller, { ...PEDAGOGIQUE, mode: "menu" })).rejects.toMatchObject({
      data: { code },
    });
    expect(await t.run((ctx) => ctx.db.query("services").collect())).toEqual([]);
  });
});

describe("services.createDrafts, several dates", () => {
  const DATES = ["2026-10-08", "2026-10-06", "2026-10-13"];

  async function services(t: Backend) {
    return await t.run(async (ctx) =>
      (await ctx.db.query("services").collect()).map((service) => service.date).toSorted(),
    );
  }

  it("creates a draft per date in one go, followed by their creator, in the order given", async () => {
    const { t, staff } = await seeded();
    const ids = await staff.as.mutation(api.services.createDrafts, {
      restaurant: "aristide",
      dates: DATES,
      mode: "items",
    });
    const rows = await t.run(async (ctx) =>
      Promise.all(ids.map((serviceId) => ctx.db.get("services", serviceId))),
    );
    expect(
      rows.map((row) => [row?.date, row?.status, row?.detail.mode, row?.followers, row?.openedBy]),
    ).toEqual(DATES.map((date) => [date, "draft", "items", [staff.userId], staff.userId]));
  });

  it("creates none when one date is taken, and names it", async () => {
    const { t, staff } = await menuDraft();
    await expect(
      staff.as.mutation(api.services.createDrafts, {
        restaurant: "pedagogique",
        dates: DATES,
        mode: "menu",
      }),
    ).rejects.toMatchObject({
      data: { code: "datesRefused", dates: [{ date: "2026-10-08", reason: "alreadyOpen" }] },
    });
    expect(await services(t)).toEqual(["2026-10-08"]);
  });

  it("names every date at fault: past, given twice, not a day, taken", async () => {
    const { t, staff } = await menuDraft();
    await expect(
      staff.as.mutation(api.services.createDrafts, {
        restaurant: "pedagogique",
        dates: ["2026-10-07", "2026-10-02", "2026-10-07", "2026-13-01", "2026-10-08"],
        mode: "menu",
      }),
    ).rejects.toMatchObject({
      data: {
        code: "datesRefused",
        dates: [
          { date: "2026-10-02", reason: "pastDate" },
          { date: "2026-10-07", reason: "duplicate" },
          { date: "2026-13-01", reason: "invalidDate" },
          { date: "2026-10-08", reason: "alreadyOpen" },
        ],
      },
    });
    expect(await services(t)).toEqual(["2026-10-08"]);
  });

  it.each([
    ["pedagogique", "menu", "done"],
    ["pedagogique", "items", "modeNotAllowed"],
    ["aristide", "menu", "done"],
    ["aristide", "items", "done"],
  ] as const)("at %s in %s mode: %s", async (restaurant, mode, expected) => {
    const { staff } = await seeded();
    const outcome = await staff.as
      .mutation(api.services.createDrafts, { restaurant, dates: DATES, mode })
      .then(() => "done", codeOf);
    expect(outcome).toBe(expected);
  });

  it(`creates ${DRAFTS_MAX} days at most at once`, async () => {
    const { t, staff } = await seeded();
    // From Tuesday 6 October 2026 on, one a day.
    const dates = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        new Date(Date.UTC(2026, 9, 6 + index)).toISOString().slice(0, 10),
      );
    await expect(
      staff.as.mutation(api.services.createDrafts, {
        restaurant: "aristide",
        dates: dates(DRAFTS_MAX + 1),
        mode: "menu",
      }),
    ).rejects.toMatchObject({ data: { code: "tooManyDates" } });
    expect(await services(t)).toEqual([]);
    const ids = await staff.as.mutation(api.services.createDrafts, {
      restaurant: "aristide",
      dates: dates(DRAFTS_MAX),
      mode: "menu",
    });
    expect(ids).toHaveLength(DRAFTS_MAX);
  });
});

describe("services.updateMenu on a draft", () => {
  it("keeps an empty menu and no seat while the day is a draft", async () => {
    const { staff, serviceId } = await menuDraft();
    await staff.as.mutation(api.services.updateMenu, {
      ...FILLED,
      serviceId,
      menu: "  ",
      capacity: 0,
      theme: " Automne ",
    });
    const view = menuView(await staff.as.query(api.services.forStaff, PEDAGOGIQUE));
    expect(view).toMatchObject({ theme: "Automne", detail: { menu: "", capacity: 0 } });
  });

  it("refuses an empty menu and no seat once published", async () => {
    const { staff, serviceId } = await menuDraft();
    await staff.as.mutation(api.services.updateMenu, { ...FILLED, serviceId });
    await staff.as.mutation(api.services.publish, { serviceId });
    await expect(
      staff.as.mutation(api.services.updateMenu, { ...FILLED, serviceId, menu: " " }),
    ).rejects.toMatchObject({ data: { code: "menuRequired" } });
    await expect(
      staff.as.mutation(api.services.updateMenu, { ...FILLED, serviceId, capacity: 0 }),
    ).rejects.toMatchObject({ data: { code: "invalidCapacity" } });
  });

  it("takes the prices and the cutoff staff chose, up to the last minute of the day", async () => {
    const { staff, serviceId } = await menuDraft();
    const typed = { student: 0, staff: 800, external: 1250 };
    const closesAt = Date.parse("2026-10-08T21:59:00.000Z");
    await staff.as.mutation(api.services.updateMenu, {
      ...FILLED,
      serviceId,
      prices: typed,
      closesAt,
    });
    const view = menuView(await staff.as.query(api.services.forStaff, PEDAGOGIQUE));
    expect(view).toMatchObject({ closesAt, detail: { prices: typed } });
  });

  it.each([
    ["a menu over 600 characters", { menu: "a".repeat(601) }, "textTooLong"],
    ["a theme over 200 characters", { theme: "a".repeat(201) }, "textTooLong"],
    ["a negative number of seats", { capacity: -1 }, "invalidCapacity"],
    ["half a seat", { capacity: 12.5 }, "invalidCapacity"],
    ["more than 500 seats", { capacity: 501 }, "invalidCapacity"],
    ["a negative price", { prices: { ...DEFAULT_PRICES, student: -1 } }, "invalidPrices"],
    [
      "a price in fractions of a cent",
      { prices: { ...DEFAULT_PRICES, student: 4.5 } },
      "invalidPrices",
    ],
    ["a price over 1 000 €", { prices: { ...DEFAULT_PRICES, external: 100_001 } }, "invalidPrices"],
    [
      "a cutoff after the day",
      { closesAt: Date.parse("2026-10-09T08:00:00.000Z") },
      "invalidCutoff",
    ],
  ])("refuses %s on a draft too", async (_case, change, code) => {
    const { staff, serviceId } = await menuDraft();
    await expect(
      staff.as.mutation(api.services.updateMenu, { ...FILLED, serviceId, ...change }),
    ).rejects.toMatchObject({ data: { code } });
  });
});

describe("services.publish", () => {
  it("refuses a menu draft without a menu or seats, and says what is missing", async () => {
    const { staff, serviceId } = await menuDraft();
    await expect(staff.as.mutation(api.services.publish, { serviceId })).rejects.toMatchObject({
      data: { code: "incomplete", missing: ["menu", "capacity"] },
    });
    await staff.as.mutation(api.services.updateMenu, { ...FILLED, serviceId, capacity: 0 });
    await expect(staff.as.mutation(api.services.publish, { serviceId })).rejects.toMatchObject({
      data: { code: "incomplete", missing: ["capacity"] },
    });
  });

  it("refuses a takeaway draft without an item", async () => {
    const { staff, serviceId } = await itemsDraft();
    await expect(staff.as.mutation(api.services.publish, { serviceId })).rejects.toMatchObject({
      data: { code: "incomplete", missing: ["items"] },
    });
  });

  it("publishes a filled-in menu day: everyone sees it", async () => {
    const { t, staff, serviceId } = await menuDraft();
    await staff.as.mutation(api.services.updateMenu, { ...FILLED, serviceId });
    await staff.as.mutation(api.services.publish, { serviceId });
    const service = await t.query(api.services.get, PEDAGOGIQUE);
    expect(service).toMatchObject({ id: serviceId, status: "open" });
    expect(menuDetail(service)).toMatchObject({ menu: FILLED.menu, capacity: 30, seatsBooked: 0 });
    const view = await staff.as.query(api.services.forStaff, PEDAGOGIQUE);
    expect(view).toMatchObject({ status: "open", missing: [] });
  });

  it("publishes a takeaway day with its items", async () => {
    const { t, staff, serviceId } = await itemsDraft();
    await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    await staff.as.mutation(api.services.publish, { serviceId });
    const service = await t.query(api.services.get, ARISTIDE);
    expect(service).toMatchObject({
      status: "open",
      detail: { mode: "items", items: [{ name: "Lasagnes", left: 10 }] },
    });
  });

  it("refuses a day already published, a cancelled one, and a past draft", async () => {
    const { t, staff, serviceId } = await menuDraft();
    await staff.as.mutation(api.services.updateMenu, { ...FILLED, serviceId });
    await staff.as.mutation(api.services.publish, { serviceId });
    await expect(staff.as.mutation(api.services.publish, { serviceId })).rejects.toMatchObject({
      data: { code: "notDraft" },
    });
    await t.run((ctx) => ctx.db.patch("services", serviceId, { status: "cancelled" }));
    await expect(staff.as.mutation(api.services.publish, { serviceId })).rejects.toMatchObject({
      data: { code: "serviceCancelled" },
    });
    await t.run((ctx) => ctx.db.patch("services", serviceId, { status: "draft" }));
    vi.setSystemTime(Date.parse("2026-10-09T07:30:00.000Z"));
    await expect(staff.as.mutation(api.services.publish, { serviceId })).rejects.toMatchObject({
      data: { code: "pastDate" },
    });
    expect(await statusOf(t, serviceId)).toBe("draft");
  });
});

describe("services.unpublish", () => {
  async function published() {
    const { t, staff, serviceId } = await menuDraft();
    await staff.as.mutation(api.services.updateMenu, { ...FILLED, serviceId });
    await staff.as.mutation(api.services.publish, { serviceId });
    return { t, staff, serviceId };
  }

  it("turns a day nobody booked back into a draft, hidden again", async () => {
    const { t, staff, serviceId } = await published();
    await staff.as.mutation(api.services.unpublish, { serviceId });
    expect(await t.query(api.services.get, PEDAGOGIQUE)).toBeNull();
    const view = menuView(await staff.as.query(api.services.forStaff, PEDAGOGIQUE));
    expect(view).toMatchObject({ status: "draft", missing: [], detail: { menu: FILLED.menu } });
  });

  it("refuses a day with an active booking, and one whose only booking was cancelled", async () => {
    const { t, staff, serviceId } = await published();
    const ana = await signedIn(t, "user", "Ana Petit");
    await ana.as.mutation(api.bookings.book, {
      session: null,
      serviceId,
      guests: ONE_SEAT,
      observation: "",
    });
    await expect(staff.as.mutation(api.services.unpublish, { serviceId })).rejects.toMatchObject({
      data: { code: "hasBookings" },
    });
    await ana.as.mutation(api.bookings.cancel, { session: null, serviceId });
    await expect(staff.as.mutation(api.services.unpublish, { serviceId })).rejects.toMatchObject({
      data: { code: "hasBookings" },
    });
    expect(await statusOf(t, serviceId)).toBe("open");
  });

  it("refuses a draft, a cancelled day and a past day", async () => {
    const { t, staff, serviceId } = await menuDraft();
    await expect(staff.as.mutation(api.services.unpublish, { serviceId })).rejects.toMatchObject({
      data: { code: "notPublished" },
    });
    await t.run((ctx) => ctx.db.patch("services", serviceId, { status: "cancelled" }));
    await expect(staff.as.mutation(api.services.unpublish, { serviceId })).rejects.toMatchObject({
      data: { code: "serviceCancelled" },
    });
    await t.run((ctx) => ctx.db.patch("services", serviceId, { status: "open" }));
    vi.setSystemTime(Date.parse("2026-10-09T07:30:00.000Z"));
    await expect(staff.as.mutation(api.services.unpublish, { serviceId })).rejects.toMatchObject({
      data: { code: "pastDate" },
    });
  });
});

describe("services.discardDraft", () => {
  it("deletes the draft and its items: the day can be created again", async () => {
    const { t, staff, serviceId } = await itemsDraft();
    await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    await staff.as.mutation(api.services.discardDraft, { serviceId });
    expect(await t.run((ctx) => ctx.db.query("services").collect())).toEqual([]);
    expect(await t.run((ctx) => ctx.db.query("items").collect())).toEqual([]);
    expect(await staff.as.query(api.services.forStaff, ARISTIDE)).toBeNull();
    await createDraft(staff.as, { ...ARISTIDE, mode: "menu" });
  });

  it("refuses a published day and a cancelled one", async () => {
    const { t, staff, serviceId } = await itemsDraft();
    await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    await staff.as.mutation(api.services.publish, { serviceId });
    await expect(staff.as.mutation(api.services.discardDraft, { serviceId })).rejects.toMatchObject(
      {
        data: { code: "notDraft" },
      },
    );
    await t.run((ctx) => ctx.db.patch("services", serviceId, { status: "cancelled" }));
    await expect(staff.as.mutation(api.services.discardDraft, { serviceId })).rejects.toMatchObject(
      {
        data: { code: "serviceCancelled" },
      },
    );
    expect(await t.run((ctx) => ctx.db.query("items").collect())).toHaveLength(1);
  });

  it("deletes nothing that a booking points at, whatever the service's status says", async () => {
    const { t, staff, serviceId } = await menuDraft();
    // Not reachable through the mutations: the guard must hold even if another path ever lets one through.
    await t.run((ctx) =>
      ctx.db.insert("bookings", {
        serviceId,
        name: "Zoé Petit",
        observation: "",
        status: "cancelled",
        detail: { mode: "menu", seats: 1, guests: ONE_SEAT },
        total: 495,
      }),
    );
    await expect(staff.as.mutation(api.services.discardDraft, { serviceId })).rejects.toMatchObject(
      {
        data: { code: "hasBookings" },
      },
    );
    expect(await statusOf(t, serviceId)).toBe("draft");
  });
});

describe("access to drafts", () => {
  const calls: [
    string,
    (as: Pick<Backend, "mutation">, serviceId: Id<"services">) => Promise<unknown>,
  ][] = [
    ["services.publish", (as, serviceId) => as.mutation(api.services.publish, { serviceId })],
    ["services.unpublish", (as, serviceId) => as.mutation(api.services.unpublish, { serviceId })],
    [
      "services.discardDraft",
      (as, serviceId) => as.mutation(api.services.discardDraft, { serviceId }),
    ],
  ];

  it.each(calls)("%s refuses a visitor and a user", async (_, call) => {
    for (const role of ["anonymous", "user"] as const) {
      const { t, serviceId } = await menuDraft();
      const as = role === "anonymous" ? t : (await signedIn(t, role, "Ana Petit")).as;
      const expected = role === "anonymous" ? "unauthenticated" : "forbidden";
      expect([role, await call(as, serviceId).then(() => "done", codeOf)]).toEqual([
        role,
        expected,
      ]);
      expect(await statusOf(t, serviceId)).toBe("draft");
    }
  });

  it("staffList refuses a visitor and a user", async () => {
    const { t } = await menuDraft();
    const ana = await signedIn(t, "user", "Ana Petit");
    for (const [caller, code] of [
      [t, "unauthenticated"],
      [ana.as, "forbidden"],
    ] as const) {
      await expect(
        caller.query(api.services.staffList, { from: "2026-10-05", to: "2026-10-25" }),
      ).rejects.toMatchObject({
        data: { code },
      });
    }
  });
});

describe("a draft does not exist outside staff", () => {
  /** A menu draft, filled in, and a takeaway draft with an item, both on 8 October. */
  async function drafts() {
    const { t, staff, serviceId: menuId } = await menuDraft();
    await staff.as.mutation(api.services.updateMenu, { ...FILLED, serviceId: menuId });
    const itemsId = await createDraft(staff.as, {
      ...ARISTIDE,
      mode: "items",
    });
    const itemId = await staff.as.mutation(api.items.add, { serviceId: itemsId, ...LASAGNE });
    const ana = await signedIn(t, "user", "Ana Petit");
    return { t, staff, ana, menuId, itemsId, itemId };
  }

  it("is left out of the public answers, for a visitor, a user and staff alike", async () => {
    const { t, staff, ana } = await drafts();
    for (const caller of [t, ana.as, staff.as]) {
      expect(await caller.query(api.services.list, { from: "2026-10-01" })).toEqual([]);
      expect(await caller.query(api.services.get, PEDAGOGIQUE)).toBeNull();
      expect(await caller.query(api.services.get, ARISTIDE)).toBeNull();
    }
  });

  it("is in the staff list, with its status", async () => {
    const { staff, menuId, itemsId } = await drafts();
    const days = await staff.as.query(api.services.staffList, { from: "2026-10-01" });
    expect(days.map((day) => [day.id, day.status])).toEqual([
      [itemsId, "draft"],
      [menuId, "draft"],
    ]);
  });

  it.each([
    ["a range ending on its date", { from: "2026-09-28", to: "2026-10-08" }, 2],
    ["a range of its date alone", { from: "2026-10-08", to: "2026-10-08" }, 2],
    ["a range ending the day before", { from: "2026-09-28", to: "2026-10-07" }, 0],
    ["a range starting the day after", { from: "2026-10-09", to: "2026-11-01" }, 0],
  ])("is in the staff list of %s, both ends included", async (_, range, count) => {
    const { staff } = await drafts();
    expect(await staff.as.query(api.services.staffList, range)).toHaveLength(count);
  });

  it("takes no booking and no order, from a user or from staff", async () => {
    const { t, staff, ana, menuId, itemsId, itemId } = await drafts();
    const lines = [{ itemId, quantity: 1, selections: [] }];
    const attempts = [
      () =>
        ana.as.mutation(api.bookings.book, {
          session: null,
          serviceId: menuId,
          guests: ONE_SEAT,
          observation: "",
        }),
      () =>
        ana.as.mutation(api.orders.order, {
          session: null,
          serviceId: itemsId,
          lines,
          observation: "",
        }),
      () =>
        staff.as.mutation(api.bookings.book, {
          session: null,
          serviceId: menuId,
          guests: ONE_SEAT,
          observation: "",
        }),
      () =>
        staff.as.mutation(api.staffBookings.add, {
          session: null,
          serviceId: menuId,
          for: { name: "Zoé Petit", className: "" },
          guests: ONE_SEAT,
          observation: "",
        }),
      () =>
        staff.as.mutation(api.staffOrders.add, {
          session: null,
          serviceId: itemsId,
          for: { account: ana.userId },
          lines,
          observation: "",
        }),
    ];
    for (const attempt of attempts) {
      await expect(attempt()).rejects.toMatchObject({ data: { code: "serviceNotFound" } });
    }
    expect(await t.run((ctx) => ctx.db.query("bookings").collect())).toEqual([]);
  });

  it("is not cancelled: it is discarded", async () => {
    const { t, staff, menuId } = await drafts();
    await expect(
      staff.as.mutation(api.services.cancel, { serviceId: menuId }),
    ).rejects.toMatchObject({ data: { code: "notPublished" } });
    expect(await statusOf(t, menuId)).toBe("draft");
  });

  it("never shows in a user's bookings", async () => {
    const { t, ana, menuId } = await drafts();
    // Not reachable through the mutations: a booking left on a day turned back into a draft by hand.
    await t.run((ctx) =>
      ctx.db.insert("bookings", {
        serviceId: menuId,
        userId: ana.userId,
        observation: "",
        status: "active",
        detail: { mode: "menu", seats: 1, guests: ONE_SEAT },
        total: 495,
      }),
    );
    expect(await ana.as.query(api.bookings.mine, {})).toEqual([]);
  });
});
