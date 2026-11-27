import type { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { monthRange } from "@/features/staff/browse";
import { staffDaysQuery, staffServiceQuery } from "@/features/staff/staff-service-query";
import { TEST_NOW } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { itemsService, menuService } from "@/test/services";
import { fillStaffDays, sessionCache } from "@/test/session";
import { itemsStaffService, planningDays, staffService } from "@/test/staff-services";

// The loaders read « today » (Monday 5 October 2026) from the clock.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

const PEDAGOGIQUE_6 =
  "mardi 6 octobre 2026, Restaurant Pédagogique : 22 / 30 réservés, suivi par vous";
const ARISTIDE_6 = "mardi 6 octobre 2026, Aristide : plats à emporter";

/**
 * Staff signed in, the days of `planningDays` (both restaurants on Tuesday 6 October), the staff pages of both
 * restaurants that Tuesday filled, and the month of November empty.
 */
function staffPlanning(): QueryClient {
  const cache = fillStaffDays(sessionCache("staff"), planningDays());
  cache.setQueryData(
    staffServiceQuery("pedagogique", "2026-10-06").queryKey,
    staffService(menuService(22, "2026-10-06")),
  );
  cache.setQueryData(
    staffServiceQuery("aristide", "2026-10-06").queryKey,
    itemsStaffService(itemsService("2026-10-06")),
  );
  const november = monthRange("2026-11-01");
  cache.setQueryData(staffDaysQuery(november.from, november.to).queryKey, []);
  return cache;
}

describe("the next service, pinned above the planning", () => {
  const card = (screen: Awaited<ReturnType<typeof renderRoute>>["screen"]) =>
    screen.getByRole("main").getByRole("link", { name: /^Prochain/u });

  it.each([
    ["the list", "/staff"],
    ["the month", "/staff?view=month"],
  ])("shows the next day the account follows, in %s, as a link to its page", async (_, url) => {
    const { screen, router } = await renderRoute(url, staffPlanning());
    await expect
      .element(card(screen))
      .toHaveAccessibleName(
        "Prochain jour suivi mardi 6 octobre 2026 Restaurant Pédagogique 22 / 30 réservés Bientôt complet",
      );
    await card(screen).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/pedagogique/2026-10-06");
  });

  it("stays the same whatever the filters leave of the planning", async () => {
    const { screen } = await renderRoute("/staff?days=mine&at=aristide", staffPlanning());
    await expect
      .element(card(screen))
      .toHaveAccessibleName(/^Prochain jour suivi mardi 6 octobre 2026 Restaurant Pédagogique/u);
  });

  it("is the next published day when the account follows none, a takeaway day with its items", async () => {
    const days = planningDays().map((day) => ({ ...day, following: false }));
    const { screen } = await renderRoute("/staff", fillStaffDays(sessionCache("staff"), days));
    await expect
      .element(card(screen))
      .toHaveAccessibleName("Prochain service mardi 6 octobre 2026 Aristide À emporter · 3 plats");
  });

  it("is not there when no published day is coming", async () => {
    const days = planningDays().filter((day) => day.date < "2026-10-06" || day.status === "draft");
    const { screen } = await renderRoute("/staff", fillStaffDays(sessionCache("staff"), days));
    await expect.element(screen.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
    await expect.element(card(screen)).not.toBeInTheDocument();
  });

  it("leads to the form that creates a day from the title line", async () => {
    const { screen, router } = await renderRoute("/staff", staffPlanning());
    await screen.getByRole("main").getByRole("link", { name: "Nouveau jour" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/open");
    await screen.getByRole("main").getByRole("link", { name: "Planning" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff");
  });
});

describe("the planning, as a list", () => {
  it("lists whole weeks, both restaurants of a date under it, and offers to create an empty weekday", async () => {
    const { screen, router } = await renderRoute("/staff", staffPlanning());
    await expect.element(screen.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
    await expect
      .element(
        screen
          .getByRole("group", { name: "Affichage du planning" })
          .getByRole("button", { name: "Liste" }),
      )
      .toHaveAttribute("aria-pressed", "true");
    const tuesday = screen.getByRole("listitem").filter({ hasText: "mardi 6 octobre 2026" });
    await expect.element(tuesday.getByRole("link")).toHaveLength(2);
    await expect.element(tuesday.getByRole("link").nth(0)).toHaveAccessibleName(ARISTIDE_6);
    await expect.element(tuesday.getByRole("link").nth(1)).toHaveAccessibleName(PEDAGOGIQUE_6);

    const thursday = screen.getByRole("listitem").filter({ hasText: "jeudi 8 octobre 2026" });
    await expect.element(thursday.getByText("Rien de prévu")).toBeVisible();
    await thursday.getByRole("link", { name: "Créer un jour le jeudi 8 octobre 2026" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/open");
    expect(router.state.location.search).toEqual({ date: "2026-10-08" });
  });

  it("opens a day from its row", async () => {
    const { screen, router } = await renderRoute("/staff", staffPlanning());
    await screen.getByRole("link", { name: ARISTIDE_6 }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/aristide/2026-10-06");
  });

  it.each([
    ["no view", "/staff"],
    ["a view it does not know", "/staff?view=weeks&from=hier"],
  ])("shows the list for %s", async (_, url) => {
    const { screen, router } = await renderRoute(url, staffPlanning());
    await expect
      .element(screen.getByRole("button", { name: "Liste" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(screen.getByRole("heading", { level: 2, name: /^Semaine du 5 octobre/u }))
      .toBeVisible();
    expect(router.state.location.search).toEqual({});
  });
});

describe("the planning, as a month", () => {
  it("switches to the month, keeping the filters, under the same title", async () => {
    const { screen, router } = await renderRoute("/staff?at=aristide", staffPlanning());
    await screen.getByRole("button", { name: "Mois" }).click();
    await expect
      .poll(() => router.state.location.search)
      .toEqual({ at: "aristide", view: "month" });
    await expect.element(screen.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
    await expect
      .element(screen.getByRole("heading", { level: 2, name: /^octobre 2026$/iu }))
      .toBeVisible();
  });

  it("picks a tapped date, even one with a single day, and opens a day from the week beside", async () => {
    const { screen, router } = await renderRoute("/staff?view=month", staffPlanning());
    const wednesday = screen.getByRole("link", { name: /^mercredi 7 octobre 2026 :/u });
    await wednesday.click();
    await expect
      .poll(() => router.state.location.search)
      .toEqual({ view: "month", on: "2026-10-07" });
    expect(router.state.location.pathname).toBe("/staff");
    await expect.element(wednesday).toHaveAttribute("aria-current", "page");

    const tuesday = screen.getByRole("link", { name: /^mardi 6 octobre 2026 :/u });
    await expect
      .element(tuesday)
      .toHaveAccessibleName(
        "mardi 6 octobre 2026 : Aristide à emporter ; Restaurant Pédagogique 22 / 30 réservés, suivi par vous",
      );
    await tuesday.click();
    await expect
      .poll(() => router.state.location.search)
      .toEqual({ view: "month", on: "2026-10-06" });
    const week = screen.getByRole("region", { name: "Semaine du 5 octobre" });
    await week.getByRole("link", { name: PEDAGOGIQUE_6 }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/pedagogique/2026-10-06");
    expect(router.state.location.search).toEqual({ view: "month" });
  });

  it("offers to create a day on an empty date of the week", async () => {
    const { screen } = await renderRoute("/staff?view=month&on=2026-10-08", staffPlanning());
    const week = screen.getByRole("region", { name: "Semaine du 5 octobre" });
    await expect
      .element(week.getByRole("link", { name: "Créer un jour le jeudi 8 octobre 2026" }))
      .toBeVisible();
  });

  it("goes to another month, and back to today", async () => {
    const { screen, router } = await renderRoute("/staff?view=month", staffPlanning());
    await screen.getByRole("link", { name: "Mois suivant" }).click();
    await expect
      .poll(() => router.state.location.search)
      .toEqual({ view: "month", on: "2026-11-01" });
    await expect
      .element(screen.getByRole("heading", { level: 2, name: /^novembre 2026$/iu }))
      .toBeVisible();
    await screen.getByRole("link", { name: "Aujourd'hui" }).click();
    await expect.poll(() => router.state.location.search).toEqual({ view: "month" });
  });
});

describe("the strip of a day page", () => {
  it("writes a date once, with a link per restaurant, the one shown marked", async () => {
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", staffPlanning());
    const strip = screen.getByRole("navigation", { name: "Jours proches" });
    const tuesday = strip.getByRole("listitem").filter({ hasText: /^mar\. 6 oct\./iu });
    await expect.element(tuesday.getByRole("link")).toHaveLength(2);
    await expect.element(tuesday.getByRole("link").nth(0)).toHaveAccessibleName(ARISTIDE_6);
    await expect
      .element(tuesday.getByRole("link", { name: PEDAGOGIQUE_6 }))
      .toHaveAttribute("aria-current", "page");
    // The past day of the week before is there too.
    await expect
      .element(
        strip.getByRole("link", { name: /^jeudi 1er octobre 2026, Restaurant Pédagogique/u }),
      )
      .toBeInTheDocument();
  });

  it("leads to the other restaurant of the same date", async () => {
    const { screen, router } = await renderRoute("/staff/pedagogique/2026-10-06", staffPlanning());
    await screen
      .getByRole("navigation", { name: "Jours proches" })
      .getByRole("link", { name: ARISTIDE_6 })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/aristide/2026-10-06");
  });

  it.each([
    ["the list", "", { from: undefined, on: undefined }, "day-2026-10-06"],
    ["the month", "?view=month", { view: "month", on: "2026-10-06" }, ""],
  ])("opens the planning on the day shown, in %s", async (_, search, expected, hash) => {
    const { screen, router } = await renderRoute(
      `/staff/pedagogique/2026-10-06${search}`,
      staffPlanning(),
    );
    await screen
      .getByRole("navigation", { name: "Jours proches" })
      .getByRole("link", { name: "Planning" })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff");
    expect(router.state.location.search).toMatchObject(
      Object.fromEntries(Object.entries(expected).filter(([, value]) => value !== undefined)),
    );
    expect(router.state.location.hash).toBe(hash);
  });

  it("has no filters: every day of both restaurants, whatever the URL keeps for the planning", async () => {
    const { screen } = await renderRoute(
      "/staff/pedagogique/2026-10-06?days=mine&at=pedagogique",
      staffPlanning(),
    );
    const strip = screen.getByRole("navigation", { name: "Jours proches" });
    await expect
      .element(strip.getByRole("link", { name: PEDAGOGIQUE_6 }))
      .toHaveAttribute("aria-current", "page");
    await expect.element(strip.getByRole("link", { name: ARISTIDE_6 })).toBeInTheDocument();
    await expect
      .element(strip.getByRole("link", { name: /^mercredi 7 octobre 2026, Aristide/u }))
      .toBeInTheDocument();
    await expect
      .element(screen.getByRole("group", { name: "Jours affichés" }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByRole("group", { name: "Restaurant" })).not.toBeInTheDocument();
  });

  it("keeps the filters in the URL, for the way back to the planning", async () => {
    const { screen, router } = await renderRoute(
      "/staff/pedagogique/2026-10-06?days=mine",
      staffPlanning(),
    );
    await screen
      .getByRole("navigation", { name: "Jours proches" })
      .getByRole("link", { name: "Planning" })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff");
    expect(router.state.location.search).toEqual({ days: "mine" });
    await expect
      .element(screen.getByRole("button", { name: "Mes jours" }))
      .toHaveAttribute("aria-pressed", "true");
  });
});
