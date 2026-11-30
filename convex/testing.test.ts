import { afterEach, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { backend, signedIn, openMenuDay, openItemsDay } from "./test.setup.ts";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it("removes the test accounts, the far-future services and their bookings, and nothing else", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-10-05T07:30:00.000Z") });
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const opening = { restaurant: "pedagogique", menu: "Menu", theme: "", note: "", capacity: 10 };
  const real = await openMenuDay(staff.as, { ...opening, date: "2026-10-06" });
  const farAway = await openMenuDay(staff.as, {
    ...opening,
    date: "3021-05-04",
    closesAt: Date.parse("3021-05-04T08:00:00.000Z"),
  });
  const camille = await signedIn(t, "user", "Camille Martin");
  const tester = await signedIn(t, "user", "E2E Tester");
  await t.run((ctx) => ctx.db.patch("users", tester.userId, { email: "tester@e2e.example" }));
  const guests = { students: 2, staff: 0, externals: 0 };
  await camille.as.mutation(api.bookings.book, {
    session: null,
    serviceId: real,
    guests,
    observation: "",
  });
  await camille.as.mutation(api.bookings.book, {
    session: null,
    serviceId: farAway,
    guests,
    observation: "",
  });
  await tester.as.mutation(api.bookings.book, {
    session: null,
    serviceId: real,
    guests,
    observation: "",
  });

  expect(await t.mutation(internal.testing.purge)).toEqual({ users: 1, services: 1, bookings: 2 });

  const dates = (await t.query(api.services.list, { from: "2026-01-01" })).map(
    (service) => service.date,
  );
  expect(dates).toEqual(["2026-10-06"]);
  expect(
    await t.query(api.services.get, { restaurant: "pedagogique", date: "2026-10-06" }),
  ).toMatchObject({
    detail: { seatsBooked: 2 },
  });
  expect(await camille.as.query(api.bookings.mine)).toMatchObject([{ service: { id: real } }]);
  const users = await t.run((ctx) => ctx.db.query("users").collect());
  expect(users.map((user) => user.name).toSorted()).toEqual(["Camille Martin", "Florian Durand"]);
});

it("removes the items of a far-future takeaway day with it", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-10-05T07:30:00.000Z") });
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const day = { restaurant: "aristide", theme: "", note: "" };
  const real = await openItemsDay(t, staff.as, { ...day, date: "2026-10-06" });
  const farAway = await openItemsDay(t, staff.as, {
    ...day,
    date: "3021-05-04",
    closesAt: Date.parse("3021-05-04T08:00:00.000Z"),
  });
  const item = { name: "Lasagnes", price: 450, stock: 5, optionGroups: [] };
  await staff.as.mutation(api.items.add, { serviceId: real, ...item });
  await staff.as.mutation(api.items.add, { serviceId: farAway, ...item });

  await t.mutation(internal.testing.purge);

  const items = await t.run((ctx) => ctx.db.query("items").collect());
  expect(items.map((left) => left.serviceId)).toEqual([real]);
});

it("opens a test day only in the far century that the purge clears, once", async () => {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  await expect(
    t.mutation(internal.testing.openDay, { restaurant: "pedagogique", date: "2026-10-06" }),
  ).rejects.toThrow(/2900-01-01/u);

  const day = { restaurant: "pedagogique", date: "3021-05-04" };
  const opened = await t.mutation(internal.testing.openDay, day);
  expect(await t.mutation(internal.testing.openDay, day)).toBe(opened);
  expect(await t.query(api.services.get, day)).toMatchObject({
    id: opened,
    closesAt: Date.parse("3021-05-04T08:00:00.000Z"),
    status: "open",
    detail: { capacity: 20, seatsBooked: 0, prices: { student: 495, staff: 610, external: 990 } },
  });

  expect(await t.mutation(internal.testing.purge)).toEqual({ users: 0, services: 1, bookings: 0 });
});

it("adds an account only on the test domain, and the purge removes it", async () => {
  const t = backend();
  await expect(
    t.mutation(internal.testing.addAccount, { email: "ana@lycee.example", name: "Ana" }),
  ).rejects.toThrow(/e2e\.example/u);
  const { as } = await signedIn(t, "admin");
  const id = await t.mutation(internal.testing.addAccount, {
    email: "Ana@E2E.example",
    name: "Ana Petit",
  });
  expect(await as.query(api.admin.accounts, {})).toContainEqual(
    expect.objectContaining({ id, email: "ana@e2e.example", role: "user" }),
  );
  expect(
    await t.mutation(internal.testing.addAccount, { email: "ana@e2e.example", name: "Autre" }),
  ).toBe(id);
  expect(await t.mutation(internal.testing.purge)).toEqual({ users: 1, services: 0, bookings: 0 });
});

it("opens a test takeaway day with the items of the demo", async () => {
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const day = { restaurant: "aristide", date: "3021-05-04" };
  const opened = await t.mutation(internal.testing.openDay, { ...day, mode: "items" });
  const service = await t.query(api.services.get, day);
  expect(service).toMatchObject({ id: opened, detail: { mode: "items" } });
  const items = service?.detail.mode === "items" ? service.detail.items : [];
  expect(items.map((item) => [item.name, item.left])).toEqual([
    ["Lasagnes maison", 12],
    ["Bowl végétarien", 2],
    ["Cookie aux noix", 20],
  ]);
  expect(await t.mutation(internal.testing.purge)).toEqual({ users: 0, services: 1, bookings: 1 });
});

it("opens a test day whose bookings closed, or with nothing left", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-10-05T07:30:00.000Z") });
  const t = backend();
  await t.mutation(internal.seed.restaurants);
  const closesAt = Date.now() - 60_000;
  const menu = { restaurant: "pedagogique", date: "3021-05-04" };
  await t.mutation(internal.testing.openDay, { ...menu, closesAt, soldOut: true });
  expect(await t.query(api.services.get, menu)).toMatchObject({
    closesAt,
    detail: { capacity: 20, seatsBooked: 20 },
  });

  const takeaway = { restaurant: "aristide", date: "3021-05-04" };
  await t.mutation(internal.testing.openDay, {
    ...takeaway,
    mode: "items",
    closesAt,
    soldOut: true,
  });
  const service = await t.query(api.services.get, takeaway);
  expect(service).toMatchObject({ closesAt });
  const items = service?.detail.mode === "items" ? service.detail.items : [];
  expect(items.map((item) => [item.name, item.left])).toEqual([
    ["Lasagnes maison", 12],
    ["Bowl végétarien", 0],
    ["Cookie aux noix", 20],
  ]);
});
