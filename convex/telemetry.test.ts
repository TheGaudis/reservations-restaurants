import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { backend, openMenuDay, signedIn, type Backend } from "./test.setup.ts";

// Monday 5 October 2026, 9:30 in Paris.
const NOW = Date.parse("2026-10-05T07:30:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

/** The captures the backend scheduled on the PostHog component: the arguments of each. */
async function scheduledCaptures(t: Backend): Promise<unknown[]> {
  const scheduled = await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect());
  return scheduled.filter((job) => job.name === "lib:capture").flatMap((job) => job.args);
}

async function bookTwoSeats(t: Backend) {
  await t.mutation(internal.seed.restaurants);
  const staff = await signedIn(t, "staff", "Florian Durand");
  const serviceId = await openMenuDay(staff.as, {
    restaurant: "pedagogique",
    date: "2026-10-06",
    menu: "Velouté, volaille, tarte",
    theme: "",
    note: "",
    capacity: 10,
  });
  const camille = await signedIn(t, "user", "Camille Martin");
  await camille.as.mutation(api.bookings.book, {
    serviceId,
    guests: { students: 2, staff: 0, externals: 0 },
    observation: "Sans gluten pour Camille",
  });
  return camille;
}

describe("telemetry of the backend", () => {
  it("sends nothing while the deployment has no project token", async () => {
    const t = backend();
    await bookTwoSeats(t);
    expect(await scheduledCaptures(t)).toStrictEqual([]);
  });

  it("records a booking under the id of the account, without anything that names a person", async () => {
    vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_test");
    const t = backend();
    const camille = await bookTwoSeats(t);
    const events = await scheduledCaptures(t);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      distinctId: camille.userId,
      event: "booking_made",
      properties: JSON.stringify({ date: "2026-10-06", seats: 2 }),
    });
    const sent = JSON.stringify(events);
    expect(sent).not.toContain("Camille");
    expect(sent).not.toContain("gluten");
    expect(sent).not.toContain("lycee.example");
  });
});
