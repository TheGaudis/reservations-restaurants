import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { sentEmails } from "./auth.helpers.js";
import { backend, signedIn, type Backend, openMenuDay, openItemsDay } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris. The takeaway day below is on Tuesday 6 and closes at 10:00 that day.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");
const AFTER_CUTOFF = Date.parse("2026-10-06T09:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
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
const FRIES = [{ groupId: "filling", choiceIds: ["fries"] }];

/** A takeaway day of Aristide selling lasagne (`stock` portions, a required filling), and a user. */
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
  const ana = await signedIn(t, "user", "Ana Petit");
  const lines = (quantity: number) => [{ itemId: lasagne, quantity, selections: FRIES }];
  return { t, staff, ana, serviceId, lasagne, lines };
}

async function leftOf(t: Backend): Promise<number[]> {
  const service = await t.query(api.services.get, DAY);
  if (service === null || service.detail.mode !== "items") throw new Error("not a takeaway day");
  return service.detail.items.map((item) => item.left);
}

const codeOf = (error: unknown) =>
  error instanceof ConvexError ? String(error.data.code) : "thrown";

const zoe = { name: "Zoé Petit", className: "1 CAP" };

describe("access", () => {
  it.each(["anonymous", "user", "staff", "admin"] as const)("adds an order as %s", async (role) => {
    const { t, serviceId, lines } = await withDay();
    const as = role === "anonymous" ? t : (await signedIn(t, role, "Bo Roux")).as;
    const outcome = await as
      .mutation(api.staffOrders.add, {
        session: null,
        serviceId,
        for: zoe,
        lines: lines(1),
        observation: "",
      })
      .then(() => "done", codeOf);
    expect(outcome).toBe(
      role === "anonymous" ? "unauthenticated" : role === "user" ? "forbidden" : "done",
    );
  });

  it.each(["anonymous", "user", "staff", "admin"] as const)(
    "changes someone's order as %s",
    async (role) => {
      const { t, staff, serviceId, lines } = await withDay();
      const bookingId = await staff.as.mutation(api.staffOrders.add, {
        session: null,
        serviceId,
        for: zoe,
        lines: lines(1),
        observation: "",
      });
      const as = role === "anonymous" ? t : (await signedIn(t, role, "Bo Roux")).as;
      const outcome = await as
        .mutation(api.staffOrders.update, { bookingId, lines: lines(2), observation: "" })
        .then(() => "done", codeOf);
      expect(outcome).toBe(
        role === "anonymous" ? "unauthenticated" : role === "user" ? "forbidden" : "done",
      );
    },
  );
});

describe("staffOrders.add", () => {
  it("orders for a typed name after the cutoff, at the items' prices, and staff read it", async () => {
    const { t, staff, serviceId, lasagne, lines } = await withDay();
    vi.setSystemTime(AFTER_CUTOFF);
    await staff.as.mutation(api.staffOrders.add, {
      session: null,
      serviceId,
      for: zoe,
      lines: lines(2),
      observation: " Sans gluten ",
    });
    const view = await staff.as.query(api.services.forStaff, DAY);
    expect(view?.bookings).toMatchObject([
      {
        accountId: null,
        name: "Zoé Petit",
        className: "1 CAP",
        observation: "Sans gluten",
        total: 900,
        lines: [{ itemId: lasagne, quantity: 2, choices: ["Frites"] }],
      },
    ]);
    expect(await leftOf(t)).toEqual([8]);
  });

  it("orders for an account, which sees it as its own and is emailed; one active order per account", async () => {
    const { t, staff, ana, serviceId, lines } = await withDay();
    await staff.as.mutation(api.staffOrders.add, {
      session: null,
      serviceId,
      for: { account: ana.userId },
      lines: lines(1),
      observation: "",
    });
    expect(await ana.as.query(api.bookings.mine)).toMatchObject([
      { status: "active", total: 450, detail: { mode: "items" } },
    ]);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect((await sentEmails(t)).map((email) => email.text ?? "")).toEqual([
      expect.stringContaining("L'équipe du restaurant a enregistré une commande à votre nom."),
    ]);
    await expect(
      staff.as.mutation(api.staffOrders.add, {
        session: null,
        serviceId,
        for: { account: ana.userId },
        lines: lines(1),
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "accountAlreadyBooked" } });
  });

  it("refuses more than the stock, an empty name and a menu day", async () => {
    const { t, staff, serviceId, lasagne, lines } = await withDay(3);
    await expect(
      staff.as.mutation(api.staffOrders.add, {
        session: null,
        serviceId,
        for: zoe,
        lines: lines(4),
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "soldOut", itemId: lasagne, left: 3 } });
    await expect(
      staff.as.mutation(api.staffOrders.add, {
        session: null,
        serviceId,
        for: { name: " ", className: "" },
        lines: lines(1),
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "nameRequired" } });
    const menuDay = await openMenuDay(staff.as, {
      restaurant: "pedagogique",
      date: DAY.date,
      menu: "Menu",
      theme: "",
      note: "",
      capacity: 10,
    });
    await expect(
      staff.as.mutation(api.staffOrders.add, {
        session: null,
        serviceId: menuDay,
        for: zoe,
        lines: lines(1),
        observation: "",
      }),
    ).rejects.toMatchObject({ data: { code: "wrongMode" } });
    expect(await leftOf(t)).toEqual([3]);
  });

  it("never sells more than the stock when staff and users order the last portions together", async () => {
    const { t, staff, serviceId, lines } = await withDay(4);
    const users = await Promise.all(["Bo", "Cy"].map((name) => signedIn(t, "user", name)));
    const results = await Promise.allSettled([
      staff.as.mutation(api.staffOrders.add, {
        session: null,
        serviceId,
        for: zoe,
        lines: lines(2),
        observation: "",
      }),
      staff.as.mutation(api.staffOrders.add, {
        session: null,
        serviceId,
        for: { name: "Léo Martin", className: "" },
        lines: lines(2),
        observation: "",
      }),
      ...users.map(({ as }) =>
        as.mutation(api.orders.order, {
          session: null,
          serviceId,
          lines: lines(2),
          observation: "",
        }),
      ),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(2);
    expect(await leftOf(t)).toEqual([0]);
  });
});

describe("staffOrders.update", () => {
  it("changes the lines, the remark and a typed name, and gives the stock back", async () => {
    const { t, staff, serviceId, lines } = await withDay();
    const bookingId = await staff.as.mutation(api.staffOrders.add, {
      session: null,
      serviceId,
      for: zoe,
      lines: lines(3),
      observation: "",
    });
    await staff.as.mutation(api.staffOrders.update, {
      bookingId,
      lines: lines(1),
      observation: "Sans sel",
      typed: { name: "Zoé Petit-Roux", className: "" },
    });
    const view = await staff.as.query(api.services.forStaff, DAY);
    expect(view?.bookings).toMatchObject([
      { name: "Zoé Petit-Roux", className: null, observation: "Sans sel", total: 450 },
    ]);
    expect(await leftOf(t)).toEqual([9]);
  });

  it("refuses to rename an account's order, and emails the account of a change", async () => {
    const { t, staff, ana, serviceId, lines } = await withDay();
    await ana.as.mutation(api.orders.order, {
      session: null,
      serviceId,
      lines: lines(1),
      observation: "",
    });
    const [order] = await ana.as.query(api.bookings.mine);
    if (order === undefined) throw new Error("no order");
    await expect(
      staff.as.mutation(api.staffOrders.update, {
        bookingId: order.id,
        lines: lines(1),
        observation: "",
        typed: zoe,
      }),
    ).rejects.toMatchObject({ data: { code: "identityFromAccount" } });
    vi.setSystemTime(AFTER_CUTOFF);
    await staff.as.mutation(api.staffOrders.update, {
      bookingId: order.id,
      lines: lines(2),
      observation: "",
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const texts = (await sentEmails(t)).map((email) => email.text ?? "");
    expect(texts).toContainEqual(
      expect.stringContaining("L'équipe du restaurant a modifié votre commande."),
    );
  });

  it("is cancelled by staffBookings.cancel, which frees its portions", async () => {
    const { t, staff, serviceId, lines } = await withDay();
    const bookingId = await staff.as.mutation(api.staffOrders.add, {
      session: null,
      serviceId,
      for: zoe,
      lines: lines(3),
      observation: "",
    });
    await staff.as.mutation(api.staffBookings.cancel, { session: null, bookingId });
    expect(await leftOf(t)).toEqual([10]);
    await expect(
      staff.as.mutation(api.staffOrders.update, { bookingId, lines: lines(1), observation: "" }),
    ).rejects.toMatchObject({ data: { code: "bookingNotFound" } });
  });
});
