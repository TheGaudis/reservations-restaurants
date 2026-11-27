import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import {
  backend,
  itemsView,
  signedIn,
  type Backend,
  openMenuDay,
  openItemsDay,
} from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris. The takeaway day below is on Tuesday 6.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const DAY = { restaurant: "aristide", date: "2026-10-06", theme: "", note: "" };

const FILLING = {
  id: "filling",
  label: "Garniture",
  min: 1,
  max: 1,
  choices: [
    { id: "fries", label: "Frites" },
    { id: "salad", label: "Salade" },
  ],
};

const LASAGNE = { name: "Lasagnes", price: 450, stock: 10, optionGroups: [FILLING] };

async function withDay() {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const serviceId = await openItemsDay(t, staff.as, DAY);
  return { t, staff, serviceId };
}

/** An order written straight into the table: the order mutations are tested in `orders.test.ts`. */
async function order(
  t: Backend,
  serviceId: Id<"services">,
  itemId: Id<"items">,
  quantity: number,
  status: "active" | "cancelled" = "active",
) {
  return await t.run(async (ctx) =>
    ctx.db.insert("bookings", {
      serviceId,
      name: "Zoé Petit",
      observation: "",
      status,
      detail: {
        mode: "items",
        lines: [
          {
            itemId,
            quantity,
            unitPrice: 450,
            selections: [{ groupId: "filling", choiceIds: ["fries"] }],
          },
        ],
      },
      total: quantity * 450,
    }),
  );
}

const codeOf = (error: unknown) =>
  error instanceof ConvexError ? String(error.data.code) : "thrown";

describe("access", () => {
  const calls: [
    string,
    (
      as: Pick<Backend, "mutation">,
      ids: { serviceId: Id<"services">; itemId: Id<"items"> },
    ) => Promise<unknown>,
  ][] = [
    [
      "services.createDraft",
      (as) =>
        as.mutation(api.services.createDraft, {
          restaurant: "aristide",
          date: "2026-10-07",
          mode: "items",
        }),
    ],
    [
      "services.updateItemsDay",
      (as, { serviceId }) =>
        as.mutation(api.services.updateItemsDay, {
          serviceId,
          theme: "",
          note: "",
          closesAt: Date.parse("2026-10-06T08:00:00.000Z"),
        }),
    ],
    ["items.add", (as, { serviceId }) => as.mutation(api.items.add, { serviceId, ...LASAGNE })],
    ["items.update", (as, { itemId }) => as.mutation(api.items.update, { itemId, ...LASAGNE })],
    ["items.move", (as, { itemId }) => as.mutation(api.items.move, { itemId, direction: "up" })],
    ["items.remove", (as, { itemId }) => as.mutation(api.items.remove, { itemId })],
  ];

  it.each(calls)(
    "%s refuses a visitor and a user, and lets staff and an admin",
    async (_, call) => {
      for (const role of ["anonymous", "user", "staff", "admin"] as const) {
        const { t, staff, serviceId } = await withDay();
        const itemId = await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
        const as = role === "anonymous" ? t : (await signedIn(t, role, "Sacha Blanc")).as;
        const outcome = await call(as, { serviceId, itemId }).then(() => "done", codeOf);
        const expected = {
          anonymous: "unauthenticated",
          user: "forbidden",
          staff: "done",
          admin: "done",
        }[role];
        expect([role, outcome]).toEqual([role, expected]);
      }
    },
  );
});

describe("takeaway days", () => {
  it("publishes a takeaway day without items, closing at 10:00 in Paris", async () => {
    const { t, serviceId } = await withDay();
    expect(await t.query(api.services.get, { restaurant: "aristide", date: DAY.date })).toEqual({
      id: serviceId,
      restaurant: "aristide",
      date: DAY.date,
      theme: "",
      note: "",
      closesAt: Date.parse("2026-10-06T08:00:00.000Z"),
      status: "open",
      detail: { mode: "items", items: [] },
    });
  });

  it("changes the texts and the cutoff with updateItemsDay, and updateMenu refuses the day", async () => {
    const { t, staff, serviceId } = await withDay();
    const closesAt = Date.parse("2026-10-06T07:00:00.000Z");
    await staff.as.mutation(api.services.updateItemsDay, {
      serviceId,
      theme: " Bento ",
      note: "Retrait à 12 h",
      closesAt,
    });
    const service = await t.query(api.services.get, { restaurant: "aristide", date: DAY.date });
    expect(service).toMatchObject({ theme: "Bento", note: "Retrait à 12 h", closesAt });
    await expect(
      staff.as.mutation(api.services.updateMenu, {
        serviceId,
        menu: "Velouté",
        theme: "",
        note: "",
        capacity: 10,
        closesAt,
        prices: { student: 495, staff: 610, external: 990 },
      }),
    ).rejects.toMatchObject({ data: { code: "wrongMode" } });
  });

  it("refuses a seat booking on a takeaway day", async () => {
    const { t, serviceId } = await withDay();
    const camille = await signedIn(t, "user");
    await expect(
      camille.as.mutation(api.bookings.book, {
        serviceId,
        guests: { students: 1, staff: 0, externals: 0 },
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "wrongMode" } });
  });
});

describe("items", () => {
  it("adds items at the end of the list, and moves them", async () => {
    const { staff, serviceId } = await withDay();
    const lasagne = await staff.as.mutation(api.items.add, {
      serviceId,
      ...LASAGNE,
      name: " Lasagnes ",
    });
    const bowl = await staff.as.mutation(api.items.add, {
      serviceId,
      name: "Bowl",
      price: 550,
      stock: 5,
      optionGroups: [],
    });
    const read = async () => {
      const view = await staff.as.query(api.services.forStaff, {
        restaurant: "aristide",
        date: DAY.date,
      });
      return view === null || view.detail.mode !== "items"
        ? []
        : view.detail.items.map((item) => item.name);
    };
    expect(await read()).toEqual(["Lasagnes", "Bowl"]);
    await staff.as.mutation(api.items.move, { itemId: bowl, direction: "up" });
    expect(await read()).toEqual(["Bowl", "Lasagnes"]);
    await staff.as.mutation(api.items.move, { itemId: bowl, direction: "up" });
    expect(await read()).toEqual(["Bowl", "Lasagnes"]);
    await staff.as.mutation(api.items.move, { itemId: lasagne, direction: "down" });
    expect(await read()).toEqual(["Bowl", "Lasagnes"]);
  });

  const group = (change: Partial<typeof FILLING>) => [{ ...FILLING, ...change }];
  const refusals: [string, Partial<typeof LASAGNE>, string][] = [
    ["an empty name", { name: "  " }, "nameRequired"],
    ["a name too long", { name: "x".repeat(81) }, "nameTooLong"],
    ["a negative price", { price: -1 }, "invalidPrice"],
    ["a price in fractions of a cent", { price: 4.5 }, "invalidPrice"],
    ["a price above 1 000 €", { price: 100_001 }, "invalidPrice"],
    ["a negative stock", { stock: -1 }, "invalidStock"],
    ["a stock in fractions", { stock: 2.5 }, "invalidStock"],
    ["a stock above 500", { stock: 501 }, "invalidStock"],
    ["a group without a label", { optionGroups: group({ label: " " }) }, "invalidOptions"],
    ["a group without choices", { optionGroups: group({ choices: [], min: 0 }) }, "invalidOptions"],
    ["a minimum above the maximum", { optionGroups: group({ min: 2, max: 1 }) }, "invalidOptions"],
    ["a maximum of zero", { optionGroups: group({ min: 0, max: 0 }) }, "invalidOptions"],
    ["a maximum above the choices", { optionGroups: group({ max: 3 }) }, "invalidOptions"],
    ["a negative minimum", { optionGroups: group({ min: -1 }) }, "invalidOptions"],
    [
      "two choices with one id",
      {
        optionGroups: group({
          choices: [
            { id: "a", label: "Frites" },
            { id: "a", label: "Salade" },
          ],
        }),
      },
      "invalidOptions",
    ],
    ["two groups with one id", { optionGroups: [FILLING, FILLING] }, "invalidOptions"],
    [
      "a choice without a label",
      { optionGroups: group({ choices: [{ id: "a", label: "" }], max: 1 }) },
      "invalidOptions",
    ],
  ];

  it.each(refusals)("refuses %s", async (_, change, code) => {
    const { t, staff, serviceId } = await withDay();
    await expect(
      staff.as.mutation(api.items.add, { serviceId, ...LASAGNE, ...change }),
    ).rejects.toMatchObject({ data: { code } });
    const itemId = await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    await expect(
      staff.as.mutation(api.items.update, { itemId, ...LASAGNE, ...change }),
    ).rejects.toMatchObject({ data: { code } });
    const items = await t.run((ctx) => ctx.db.query("items").collect());
    expect(items.map((item) => item.name)).toEqual(["Lasagnes"]);
  });

  it("refuses items on a menu day and on a cancelled day", async () => {
    const { staff, serviceId } = await withDay();
    const menuDay = await openMenuDay(staff.as, {
      restaurant: "pedagogique",
      date: DAY.date,
      menu: "Velouté",
      theme: "",
      note: "",
      capacity: 10,
    });
    await expect(
      staff.as.mutation(api.items.add, { serviceId: menuDay, ...LASAGNE }),
    ).rejects.toMatchObject({ data: { code: "wrongMode" } });
    const itemId = await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    await staff.as.mutation(api.services.cancel, { serviceId });
    await expect(staff.as.mutation(api.items.update, { itemId, ...LASAGNE })).rejects.toMatchObject(
      { data: { code: "serviceCancelled" } },
    );
  });

  it("keeps the stock at or above the portions of the active orders", async () => {
    const { t, staff, serviceId } = await withDay();
    const itemId = await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    await order(t, serviceId, itemId, 3);
    await order(t, serviceId, itemId, 4, "cancelled");
    await expect(
      staff.as.mutation(api.items.update, { itemId, ...LASAGNE, stock: 2 }),
    ).rejects.toMatchObject({ data: { code: "stockBelowOrdered" } });
    await staff.as.mutation(api.items.update, { itemId, ...LASAGNE, stock: 3, price: 500 });
    const view = await staff.as.query(api.services.forStaff, {
      restaurant: "aristide",
      date: DAY.date,
    });
    expect(view?.detail).toEqual({
      mode: "items",
      items: [
        { id: itemId, name: "Lasagnes", price: 500, stock: 3, ordered: 3, optionGroups: [FILLING] },
      ],
    });
    const visible = await t.query(api.services.get, { restaurant: "aristide", date: DAY.date });
    expect(visible?.detail).toEqual({
      mode: "items",
      items: [{ id: itemId, name: "Lasagnes", price: 500, left: 0, optionGroups: [FILLING] }],
    });
  });

  it("keeps an option choice that an active order holds", async () => {
    const { t, staff, serviceId } = await withDay();
    const itemId = await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    await order(t, serviceId, itemId, 1);
    const withoutFries = [{ ...FILLING, choices: [{ id: "salad", label: "Salade" }] }];
    await expect(
      staff.as.mutation(api.items.update, { itemId, ...LASAGNE, optionGroups: withoutFries }),
    ).rejects.toMatchObject({ data: { code: "choiceOrdered" } });
    await expect(
      staff.as.mutation(api.items.update, { itemId, ...LASAGNE, optionGroups: [] }),
    ).rejects.toMatchObject({ data: { code: "choiceOrdered" } });
    // Renamed, the choice stays the same one.
    const renamed = [
      {
        ...FILLING,
        label: "Accompagnement",
        choices: [
          { id: "fries", label: "Frites maison" },
          { id: "potatoes", label: "Pommes sautées" },
        ],
      },
    ];
    await staff.as.mutation(api.items.update, { itemId, ...LASAGNE, optionGroups: renamed });
  });

  it("removes an item no active order holds; a cancelled order then reads it as removed", async () => {
    const { t, staff, serviceId } = await withDay();
    const itemId = await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    const active = await order(t, serviceId, itemId, 1);
    await order(t, serviceId, itemId, 2, "cancelled");
    await expect(staff.as.mutation(api.items.remove, { itemId })).rejects.toMatchObject({
      data: { code: "itemOrdered" },
    });
    await t.run((ctx) => ctx.db.patch("bookings", active, { status: "cancelled" }));
    await staff.as.mutation(api.items.remove, { itemId });
    const view = itemsView(
      await staff.as.query(api.services.forStaff, { restaurant: "aristide", date: DAY.date }),
    );
    expect(view.detail.items).toEqual([]);
    expect(view.bookings.flatMap((booking) => booking.lines.map((line) => line.name))).toEqual([
      null,
      null,
    ]);
  });
});

describe("the public view of a takeaway day", () => {
  it("gives each item its name, price, options and portions left, and nothing of the orders", async () => {
    const { t, staff, serviceId } = await withDay();
    const itemId = await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    await order(t, serviceId, itemId, 3);
    await order(t, serviceId, itemId, 5, "cancelled");
    const expected = {
      id: serviceId,
      restaurant: "aristide",
      date: DAY.date,
      theme: "",
      note: "",
      closesAt: Date.parse("2026-10-06T08:00:00.000Z"),
      status: "open",
      detail: {
        mode: "items",
        items: [{ id: itemId, name: "Lasagnes", price: 450, left: 7, optionGroups: [FILLING] }],
      },
    };
    expect(
      await t.query(api.services.get, { restaurant: "aristide", date: DAY.date }),
    ).toStrictEqual(expected);
    expect(await t.query(api.services.list, { from: DAY.date })).toStrictEqual([expected]);
  });
});

describe("services.forStaff on a takeaway day", () => {
  it("lists the orders with their lines read from the items, and counts the active ones", async () => {
    const { t, staff, serviceId } = await withDay();
    const itemId = await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    const bookingId = await order(t, serviceId, itemId, 2);
    await order(t, serviceId, itemId, 1, "cancelled");
    const view = await staff.as.query(api.services.forStaff, {
      restaurant: "aristide",
      date: DAY.date,
    });
    expect(view?.totals).toEqual({ bookings: 1, observations: 0 });
    expect(view?.bookings).toContainEqual({
      id: bookingId,
      status: "active",
      accountId: null,
      name: "Zoé Petit",
      className: null,
      observation: "",
      total: 900,
      lines: [
        {
          itemId,
          name: "Lasagnes",
          quantity: 2,
          unitPrice: 450,
          choices: ["Frites"],
          selections: [{ groupId: "filling", choiceIds: ["fries"] }],
        },
      ],
    });
  });

  it("cancels the orders with the day", async () => {
    const { t, staff, serviceId } = await withDay();
    const itemId = await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    await order(t, serviceId, itemId, 2);
    expect(await staff.as.mutation(api.services.cancel, { serviceId })).toBe(1);
    const statuses = await t.run(async (ctx) =>
      (await ctx.db.query("bookings").collect()).map((booking) => booking.status),
    );
    expect(statuses).toEqual(["cancelled"]);
  });
});

describe("services.staffList on a takeaway day", () => {
  it("counts the active orders, not the cancelled ones; the public list has no such count", async () => {
    const { t, staff, serviceId } = await withDay();
    const itemId = await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    await order(t, serviceId, itemId, 2);
    await order(t, serviceId, itemId, 1);
    await order(t, serviceId, itemId, 4, "cancelled");
    const [day] = await staff.as.query(api.services.staffList, { from: DAY.date, to: DAY.date });
    expect(day?.detail).toMatchObject({ mode: "items", orders: 2 });
    const [shown] = await staff.as.query(api.services.list, { from: DAY.date, to: DAY.date });
    expect(shown?.detail).not.toHaveProperty("orders");
  });

  it("counts no order on a draft", async () => {
    const { staff } = await withDay();
    const draftId = await staff.as.mutation(api.services.createDraft, {
      restaurant: "aristide",
      date: "2026-10-09",
      mode: "items",
    });
    await staff.as.mutation(api.items.add, { serviceId: draftId, ...LASAGNE });
    const [day] = await staff.as.query(api.services.staffList, {
      from: "2026-10-09",
      to: "2026-10-09",
    });
    expect(day?.detail).toMatchObject({ mode: "items", orders: 0 });
  });
});

describe("items.copyFrom", () => {
  const BOWL = { name: "Bowl végétarien", price: 550, stock: 6, optionGroups: [] };

  /** The takeaway day of `DAY` with two items, and a takeaway draft of Aristide on 9 October with one. */
  async function withSource() {
    const { t, staff, serviceId: sourceId } = await withDay();
    await staff.as.mutation(api.items.add, { serviceId: sourceId, ...LASAGNE });
    await staff.as.mutation(api.items.add, { serviceId: sourceId, ...BOWL });
    const targetId = await staff.as.mutation(api.services.createDraft, {
      restaurant: "aristide",
      date: "2026-10-09",
      mode: "items",
    });
    await staff.as.mutation(api.items.add, {
      serviceId: targetId,
      name: "Cookie",
      price: 150,
      stock: 20,
      optionGroups: [],
    });
    return { t, staff, sourceId, targetId };
  }

  async function itemsOfDay(t: Backend, serviceId: Id<"services">) {
    return await t.run(async (ctx) =>
      (
        await ctx.db
          .query("items")
          .withIndex("by_service", (q) => q.eq("serviceId", serviceId))
          .collect()
      )
        .toSorted((a, b) => a.position - b.position)
        .map(({ name, price, stock, optionGroups }) => ({ name, price, stock, optionGroups })),
    );
  }

  it("appends every item of the other day, in its order, with prices, stock and options", async () => {
    const { t, staff, sourceId, targetId } = await withSource();
    expect(
      await staff.as.mutation(api.items.copyFrom, { serviceId: targetId, fromServiceId: sourceId }),
    ).toBe(2);
    expect(await itemsOfDay(t, targetId)).toEqual([
      { name: "Cookie", price: 150, stock: 20, optionGroups: [] },
      LASAGNE,
      BOWL,
    ]);
    // The day copied from keeps its items.
    expect(await itemsOfDay(t, sourceId)).toEqual([LASAGNE, BOWL]);
  });

  it("copies onto a published day, and from a cancelled one", async () => {
    const { t, staff, sourceId, targetId } = await withSource();
    await staff.as.mutation(api.services.publish, { serviceId: targetId });
    await staff.as.mutation(api.services.cancel, { serviceId: sourceId });
    await staff.as.mutation(api.items.copyFrom, { serviceId: targetId, fromServiceId: sourceId });
    expect(await itemsOfDay(t, targetId)).toHaveLength(3);
  });

  it.each([
    ["the target serves a menu", "wrongMode"],
    ["the target is cancelled", "serviceCancelled"],
    ["the source serves a menu", "sourceWrongMode"],
    ["the source is of the other restaurant", "sourceOtherRestaurant"],
    ["the source has no item", "sourceEmpty"],
    ["the source is the day itself", "sourceEmpty"],
    ["the source does not exist", "sourceNotFound"],
  ])("refuses when %s: %s", async (situation, code) => {
    const { t, staff, sourceId, targetId } = await withSource();
    const menuId = await openMenuDay(staff.as, {
      restaurant: "aristide",
      date: "2026-10-12",
      menu: "Blanquette",
      theme: "",
      note: "",
      capacity: 20,
    });
    const otherRestaurant = await t.run(async (ctx) => {
      const pedagogique = await ctx.db
        .query("restaurants")
        .withIndex("by_slug", (q) => q.eq("slug", "pedagogique"))
        .unique();
      if (pedagogique === null) throw new Error("missing restaurant");
      const id = await ctx.db.insert("services", {
        restaurantId: pedagogique._id,
        date: "2026-10-06",
        theme: "",
        note: "",
        closesAt: Date.parse("2026-10-06T08:00:00.000Z"),
        status: "open",
        detail: { mode: "items" },
      });
      await ctx.db.insert("items", { serviceId: id, ...LASAGNE, position: 0 });
      return id;
    });
    const emptyId = await staff.as.mutation(api.services.createDraft, {
      restaurant: "aristide",
      date: "2026-10-13",
      mode: "items",
    });
    const goneId = await staff.as.mutation(api.services.createDraft, {
      restaurant: "aristide",
      date: "2026-10-14",
      mode: "items",
    });
    await staff.as.mutation(api.services.discardDraft, { serviceId: goneId });
    if (situation === "the target is cancelled") {
      await t.run((ctx) => ctx.db.patch("services", targetId, { status: "cancelled" }));
    }
    const args = {
      "the target serves a menu": { serviceId: menuId, fromServiceId: sourceId },
      "the target is cancelled": { serviceId: targetId, fromServiceId: sourceId },
      "the source serves a menu": { serviceId: targetId, fromServiceId: menuId },
      "the source is of the other restaurant": {
        serviceId: targetId,
        fromServiceId: otherRestaurant,
      },
      "the source has no item": { serviceId: targetId, fromServiceId: emptyId },
      "the source is the day itself": { serviceId: targetId, fromServiceId: targetId },
      "the source does not exist": { serviceId: targetId, fromServiceId: goneId },
    }[situation];
    if (args === undefined) throw new Error(situation);
    await expect(staff.as.mutation(api.items.copyFrom, args)).rejects.toMatchObject({
      data: { code },
    });
    expect(await itemsOfDay(t, targetId)).toHaveLength(1);
  });

  it("refuses a visitor and a user, and lets staff and an admin", async () => {
    for (const role of ["anonymous", "user", "staff", "admin"] as const) {
      const { t, sourceId, targetId } = await withSource();
      const as = role === "anonymous" ? t : (await signedIn(t, role, "Sacha Blanc")).as;
      const outcome = await as
        .mutation(api.items.copyFrom, { serviceId: targetId, fromServiceId: sourceId })
        .then(() => "done", codeOf);
      const expected = {
        anonymous: "unauthenticated",
        user: "forbidden",
        staff: "done",
        admin: "done",
      }[role];
      expect([role, outcome]).toEqual([role, expected]);
    }
  });
});

describe("items.copySources", () => {
  it("lists the earlier takeaway days of the restaurant that have items, the latest first", async () => {
    const { t, staff, serviceId } = await withDay();
    await staff.as.mutation(api.items.add, { serviceId, ...LASAGNE });
    await staff.as.mutation(api.items.add, {
      serviceId,
      name: "Cookie",
      price: 150,
      stock: 20,
      optionGroups: [],
    });
    // A cancelled day with an item, a draft without, a menu day, a later day: only the first counts with DAY.
    const later = await staff.as.mutation(api.services.createDraft, {
      restaurant: "aristide",
      date: "2026-10-09",
      mode: "items",
    });
    await staff.as.mutation(api.items.add, { serviceId: later, ...LASAGNE });
    await staff.as.mutation(api.services.createDraft, {
      restaurant: "aristide",
      date: "2026-10-07",
      mode: "items",
    });
    await openMenuDay(staff.as, {
      restaurant: "aristide",
      date: "2026-10-08",
      menu: "Blanquette",
      theme: "",
      note: "",
      capacity: 20,
    });
    const cancelled = await t.run(async (ctx) => {
      const service = await ctx.db.get("services", serviceId);
      if (service === null) throw new Error("missing day");
      const id = await ctx.db.insert("services", {
        restaurantId: service.restaurantId,
        date: "2026-09-29",
        theme: "Italie",
        note: "",
        closesAt: Date.parse("2026-09-29T08:00:00.000Z"),
        status: "cancelled",
        detail: { mode: "items" },
      });
      await ctx.db.insert("items", { serviceId: id, ...LASAGNE, position: 0 });
      return id;
    });
    const sources = await staff.as.query(api.items.copySources, {
      restaurant: "aristide",
      date: "2026-10-12",
    });
    expect(sources).toEqual([
      { id: later, date: "2026-10-09", theme: "", status: "draft", items: ["Lasagnes"] },
      { id: serviceId, date: DAY.date, theme: "", status: "open", items: ["Lasagnes", "Cookie"] },
      {
        id: cancelled,
        date: "2026-09-29",
        theme: "Italie",
        status: "cancelled",
        items: ["Lasagnes"],
      },
    ]);
    expect(
      await staff.as.query(api.items.copySources, {
        restaurant: "pedagogique",
        date: "2026-10-12",
      }),
    ).toEqual([]);
    expect(
      await staff.as.query(api.items.copySources, { restaurant: "aristide", date: DAY.date }),
    ).toEqual([sources[2]]);
  });

  it("refuses a visitor and a user", async () => {
    const { t } = await withDay();
    const ana = await signedIn(t, "user", "Ana Petit");
    for (const [caller, code] of [
      [t, "unauthenticated"],
      [ana.as, "forbidden"],
    ] as const) {
      await expect(
        caller.query(api.items.copySources, { restaurant: "aristide", date: "2026-10-12" }),
      ).rejects.toMatchObject({ data: { code } });
    }
  });
});
