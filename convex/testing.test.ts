import { afterEach, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { backend, signedIn } from "./test.setup.ts";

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
  const real = await staff.as.mutation(api.services.openMenu, { ...opening, date: "2026-10-06" });
  const farAway = await staff.as.mutation(api.services.openMenu, {
    ...opening,
    date: "3021-05-04",
    closesAt: Date.parse("3021-05-04T08:00:00.000Z"),
  });
  const camille = await signedIn(t, "user", "Camille Martin");
  const tester = await signedIn(t, "user", "E2E Tester");
  await t.run((ctx) => ctx.db.patch("users", tester.userId, { email: "tester@e2e.example" }));
  const guests = { students: 2, staff: 0, externals: 0 };
  await camille.as.mutation(api.bookings.book, { serviceId: real, guests, observation: "" });
  await camille.as.mutation(api.bookings.book, { serviceId: farAway, guests, observation: "" });
  await tester.as.mutation(api.bookings.book, { serviceId: real, guests, observation: "" });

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
