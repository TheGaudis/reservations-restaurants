import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { sentEmails } from "./auth.helpers.js";
import { backend, signedIn, type Backend, openMenuDay, openItemsDay } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris. The takeaway day below is on Tuesday 6 and closes at 10:00 that day.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const DAY = { restaurant: "aristide", date: "2026-10-06" };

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
const WITHOUT = {
  id: "without",
  label: "Sans",
  min: 0,
  max: 2,
  choices: [
    { id: "onions", label: "Oignons" },
    { id: "coriander", label: "Coriandre" },
  ],
};

const FRIES = [{ groupId: "filling", choiceIds: ["fries"] }];

/** A takeaway day of Aristide with lasagne (stock `stock`, a required filling) and a bowl (optional extras). */
async function withDay(stock = 10) {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const serviceId = await openItemsDay(t, staff.as, {
    ...DAY,
    theme: "",
    note: "",
  });
  const lasagne = await staff.as.mutation(api.items.add, {
    serviceId,
    name: "Lasagnes",
    price: 450,
    stock,
    optionGroups: [FILLING],
  });
  const bowl = await staff.as.mutation(api.items.add, {
    serviceId,
    name: "Bowl",
    price: 550,
    stock: 5,
    optionGroups: [WITHOUT],
  });
  const ana = await signedIn(t, "user", "Ana Petit");
  return { t, staff, ana, serviceId, lasagne, bowl };
}

async function leftOf(t: Backend) {
  const service = await t.query(api.services.get, DAY);
  if (service === null || service.detail.mode !== "items") throw new Error("not a takeaway day");
  return service.detail.items.map((item) => item.left);
}

const codeOf = (error: unknown) =>
  error instanceof ConvexError ? String(error.data.code) : "thrown";

describe("access", () => {
  it.each(["anonymous", "user", "staff", "admin"] as const)("orders as %s", async (role) => {
    const { t, serviceId, lasagne } = await withDay();
    const as = role === "anonymous" ? t : (await signedIn(t, role, "Bo Roux")).as;
    const outcome = await as
      .mutation(api.orders.order, {
        session: null,
        serviceId,
        lines: [{ itemId: lasagne, quantity: 1, selections: FRIES }],
        observation: "",
      })
      .then(() => "done", codeOf);
    expect(outcome).toBe(role === "anonymous" ? "unauthenticated" : "done");
  });

  it("refuses a change of an order to a visitor", async () => {
    const { t, serviceId } = await withDay();
    await expect(
      t.mutation(api.orders.update, { session: null, serviceId, lines: [], observation: "" }),
    ).rejects.toMatchObject({ data: { code: "unauthenticated" } });
  });
});

describe("orders.order", () => {
  it("copies each item's price into its line, totals them and shows the order to its account", async () => {
    const { t, ana, serviceId, lasagne, bowl } = await withDay();
    await ana.as.mutation(api.orders.order, {
      session: null,
      serviceId,
      lines: [
        { itemId: lasagne, quantity: 2, selections: FRIES },
        {
          itemId: bowl,
          quantity: 1,
          selections: [{ groupId: "without", choiceIds: ["coriander", "onions"] }],
        },
      ],
      observation: " Sans gluten ",
    });
    expect(await leftOf(t)).toEqual([8, 4]);
    const [mine] = await ana.as.query(api.bookings.mine);
    expect(mine).toMatchObject({
      status: "active",
      observation: "Sans gluten",
      total: 2 * 450 + 550,
      detail: {
        mode: "items",
        lines: [
          { itemId: lasagne, name: "Lasagnes", quantity: 2, unitPrice: 450, choices: ["Frites"] },
          {
            itemId: bowl,
            name: "Bowl",
            quantity: 1,
            unitPrice: 550,
            choices: ["Oignons", "Coriandre"],
          },
        ],
      },
    });
    const stored = await t.run((ctx) => ctx.db.query("bookings").collect());
    expect(stored[0]?.detail).toEqual({
      mode: "items",
      lines: [
        { itemId: lasagne, quantity: 2, unitPrice: 450, selections: FRIES },
        {
          itemId: bowl,
          quantity: 1,
          unitPrice: 550,
          selections: [{ groupId: "without", choiceIds: ["onions", "coriander"] }],
        },
      ],
    });
  });

  it("keeps the price of a line when the item's price changes afterwards", async () => {
    const { ana, staff, serviceId, lasagne } = await withDay();
    await ana.as.mutation(api.orders.order, {
      session: null,
      serviceId,
      lines: [{ itemId: lasagne, quantity: 1, selections: FRIES }],
      observation: "",
    });
    await staff.as.mutation(api.items.update, {
      itemId: lasagne,
      name: "Lasagnes maison",
      price: 500,
      stock: 10,
      optionGroups: [FILLING],
    });
    const [mine] = await ana.as.query(api.bookings.mine);
    expect(mine?.total).toBe(450);
    expect(mine?.detail).toMatchObject({ lines: [{ name: "Lasagnes maison", unitPrice: 450 }] });
  });

  const selections: [string, { groupId: string; choiceIds: string[] }[]][] = [
    ["no choice in a required group", []],
    ["two choices in a group of one", [{ groupId: "filling", choiceIds: ["fries", "salad"] }]],
    ["an unknown choice", [{ groupId: "filling", choiceIds: ["rice"] }]],
    ["an unknown group", [...FRIES, { groupId: "sauce", choiceIds: ["fries"] }]],
    ["the same choice twice", [{ groupId: "filling", choiceIds: ["fries", "fries"] }]],
    ["the same group twice", [...FRIES, ...FRIES]],
  ];

  it.each(selections)("refuses %s", async (_, chosen) => {
    const { t, ana, serviceId, lasagne } = await withDay();
    await expect(
      ana.as.mutation(api.orders.order, {
        session: null,
        serviceId,
        lines: [{ itemId: lasagne, quantity: 1, selections: chosen }],
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "invalidSelections" } });
    expect(await leftOf(t)).toEqual([10, 5]);
  });

  it.each([
    ["no line", 0, 1],
    ["no portion", 1, 0],
    ["a part of a portion", 1, 1.5],
    ["more than 20 portions on a line", 1, 21],
    ["more than 20 lines", 21, 1],
  ])("refuses %s", async (_, lineCount, quantity) => {
    const { ana, serviceId, bowl } = await withDay();
    const line = { itemId: bowl, quantity, selections: [] };
    await expect(
      ana.as.mutation(api.orders.order, {
        session: null,
        serviceId,
        lines: Array.from({ length: lineCount }, () => line),
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "invalidLines" } });
  });

  it("refuses an item of another day", async () => {
    const { t, ana, staff, serviceId } = await withDay();
    const otherDay = await openItemsDay(t, staff.as, {
      ...DAY,
      date: "2026-10-07",
      theme: "",
      note: "",
    });
    const elsewhere = await staff.as.mutation(api.items.add, {
      serviceId: otherDay,
      name: "Cookie",
      price: 150,
      stock: 10,
      optionGroups: [],
    });
    await expect(
      ana.as.mutation(api.orders.order, {
        session: null,
        serviceId,
        lines: [{ itemId: elsewhere, quantity: 1, selections: [] }],
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "unknownItem" } });
  });

  it("counts the lines of one item together against its stock", async () => {
    const { t, ana, serviceId, lasagne } = await withDay(3);
    await expect(
      ana.as.mutation(api.orders.order, {
        session: null,
        serviceId,
        lines: [
          { itemId: lasagne, quantity: 2, selections: FRIES },
          {
            itemId: lasagne,
            quantity: 2,
            selections: [{ groupId: "filling", choiceIds: ["salad"] }],
          },
        ],
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "soldOut", itemId: lasagne, left: 3 } });
    expect(await leftOf(t)).toEqual([3, 5]);
  });

  it("never sells more than the stock when orders arrive together for the last portions", async () => {
    const { t, serviceId, lasagne } = await withDay(4);
    const users = await Promise.all(
      ["Bo", "Cy", "Di", "Eli", "Flo"].map((name) => signedIn(t, "user", name)),
    );
    const results = await Promise.allSettled(
      users.map(({ as }) =>
        as.mutation(api.orders.order, {
          session: null,
          serviceId,
          lines: [{ itemId: lasagne, quantity: 2, selections: FRIES }],
          observation: "",
        }),
      ),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(2);
    expect(await leftOf(t)).toEqual([0, 5]);
  });

  it("keeps one active order per account, and a new one once it is cancelled", async () => {
    const { ana, serviceId, bowl } = await withDay();
    const args = {
      serviceId,
      lines: [{ itemId: bowl, quantity: 1, selections: [] }],
      observation: "",
      session: null,
    };
    await ana.as.mutation(api.orders.order, args);
    await expect(ana.as.mutation(api.orders.order, args)).rejects.toMatchObject({
      data: { code: "alreadyBooked" },
    });
    await ana.as.mutation(api.bookings.cancel, { session: null, serviceId });
    await ana.as.mutation(api.orders.order, args);
  });

  it("refuses a user after the cutoff, and lets staff order", async () => {
    const { ana, staff, serviceId, bowl } = await withDay();
    vi.setSystemTime(Date.parse("2026-10-06T08:00:00.000Z"));
    const args = {
      serviceId,
      lines: [{ itemId: bowl, quantity: 1, selections: [] }],
      observation: "",
      session: null,
    };
    await expect(ana.as.mutation(api.orders.order, args)).rejects.toMatchObject({
      data: { code: "tooLate" },
    });
    await staff.as.mutation(api.orders.order, args);
  });

  it("refuses an order on a menu day, and seats on a takeaway day", async () => {
    const { ana, staff, serviceId, bowl } = await withDay();
    const menuDay = await openMenuDay(staff.as, {
      restaurant: "pedagogique",
      date: DAY.date,
      menu: "Velouté",
      theme: "",
      note: "",
      capacity: 10,
    });
    await expect(
      ana.as.mutation(api.orders.order, {
        session: null,
        serviceId: menuDay,
        lines: [{ itemId: bowl, quantity: 1, selections: [] }],
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "wrongMode" } });
    await expect(
      ana.as.mutation(api.bookings.update, {
        session: null,
        serviceId,
        guests: { students: 1, staff: 0, externals: 0 },
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "wrongMode" } });
  });

  it("asks for a name in the profile first", async () => {
    const { t, serviceId, bowl } = await withDay();
    const nameless = await signedIn(t, "user", "Sans Nom");
    await t.run((ctx) => ctx.db.patch("users", nameless.userId, { name: "" }));
    await expect(
      nameless.as.mutation(api.orders.order, {
        session: null,
        serviceId,
        lines: [{ itemId: bowl, quantity: 1, selections: [] }],
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "profileIncomplete" } });
  });
});

describe("orders.update", () => {
  async function ordered() {
    const setup = await withDay(4);
    await setup.ana.as.mutation(api.orders.order, {
      session: null,
      serviceId: setup.serviceId,
      lines: [{ itemId: setup.lasagne, quantity: 3, selections: FRIES }],
      observation: "",
    });
    return setup;
  }

  it("gives back the order's own portions before checking the stock", async () => {
    const { t, ana, serviceId, lasagne } = await ordered();
    await ana.as.mutation(api.orders.update, {
      session: null,
      serviceId,
      lines: [{ itemId: lasagne, quantity: 4, selections: FRIES }],
      observation: "",
    });
    expect(await leftOf(t)).toEqual([0, 5]);
    await expect(
      ana.as.mutation(api.orders.update, {
        session: null,
        serviceId,
        lines: [{ itemId: lasagne, quantity: 5, selections: FRIES }],
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "soldOut", left: 4 } });
  });

  it("keeps the price of an item the order held, and prices an added item as of now", async () => {
    const { ana, staff, serviceId, lasagne, bowl } = await ordered();
    for (const [itemId, name, price, optionGroups] of [
      [lasagne, "Lasagnes", 480, [FILLING]],
      [bowl, "Bowl", 600, [WITHOUT]],
    ] as const) {
      await staff.as.mutation(api.items.update, {
        itemId,
        name,
        price,
        stock: 5,
        optionGroups: [...optionGroups],
      });
    }
    await ana.as.mutation(api.orders.update, {
      session: null,
      serviceId,
      lines: [
        { itemId: lasagne, quantity: 1, selections: FRIES },
        { itemId: bowl, quantity: 1, selections: [] },
      ],
      observation: "",
    });
    const [mine] = await ana.as.query(api.bookings.mine);
    expect(mine?.total).toBe(450 + 600);
  });

  it("refuses an account without an order", async () => {
    const { t, serviceId, bowl } = await withDay();
    const bo = await signedIn(t, "user", "Bo Roux");
    await expect(
      bo.as.mutation(api.orders.update, {
        session: null,
        serviceId,
        lines: [{ itemId: bowl, quantity: 1, selections: [] }],
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "bookingNotFound" } });
  });

  it("frees the portions when the order is cancelled", async () => {
    const { t, ana, serviceId } = await ordered();
    await ana.as.mutation(api.bookings.cancel, { session: null, serviceId });
    expect(await leftOf(t)).toEqual([4, 5]);
  });
});

describe("emails about an order", () => {
  async function emailsAfter(t: Backend) {
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    return (await sentEmails(t)).map((email) => email.text ?? "");
  }

  it("lists the lines with their choices in the confirmation", async () => {
    const { t, ana, serviceId, lasagne, bowl } = await withDay();
    await ana.as.mutation(api.orders.order, {
      session: null,
      serviceId,
      lines: [
        { itemId: lasagne, quantity: 2, selections: FRIES },
        { itemId: bowl, quantity: 1, selections: [] },
      ],
      observation: "",
    });
    const [text] = await emailsAfter(t);
    expect(text).toContain(
      "Aristide\nmardi 6 octobre\n2 × Lasagnes (Frites)\n1 × Bowl\nÀ régler sur place : 14,50\u00A0€",
    );
  });

  it("reminds an order the evening before, with the note of the day", async () => {
    const { t, ana, serviceId, bowl } = await withDay();
    await t.run(async (ctx) => {
      await ctx.db.patch("services", serviceId, {
        note: "Retrait au comptoir à partir de 11 h 45",
      });
    });
    await ana.as.mutation(api.orders.order, {
      session: null,
      serviceId,
      lines: [{ itemId: bowl, quantity: 2, selections: [] }],
      observation: "",
    });
    await emailsAfter(t);
    vi.setSystemTime(Date.parse("2026-10-05T15:00:00.000Z"));
    expect(await t.mutation(internal.reminders.send)).toBe(1);
    const texts = await emailsAfter(t);
    expect(texts.at(-1)).toContain(
      "Vous avez commandé des plats à emporter pour demain.\n\nAristide\nmardi 6 octobre\nRetrait au comptoir à partir de 11 h 45\n2 × Bowl\nÀ régler sur place : 11,00\u00A0€",
    );
  });

  it("tells the account when staff cancel its order", async () => {
    const { t, ana, staff, serviceId, bowl } = await withDay();
    const bookingId: Id<"bookings"> = await ana.as.mutation(api.orders.order, {
      session: null,
      serviceId,
      lines: [{ itemId: bowl, quantity: 1, selections: [] }],
      observation: "",
    });
    await staff.as.mutation(api.staffBookings.cancel, { session: null, bookingId });
    const texts = await emailsAfter(t);
    expect(texts.at(-1)).toContain("L'équipe du restaurant a annulé votre commande");
  });

  it("tells the account when staff cancel the day, and its order with it", async () => {
    const { t, ana, staff, serviceId, bowl } = await withDay();
    await ana.as.mutation(api.orders.order, {
      session: null,
      serviceId,
      lines: [{ itemId: bowl, quantity: 1, selections: [] }],
      observation: "",
    });
    await staff.as.mutation(api.services.cancel, { serviceId });
    const texts = await emailsAfter(t);
    expect(texts.at(-1)).toContain("et votre commande avec lui");
  });
});
