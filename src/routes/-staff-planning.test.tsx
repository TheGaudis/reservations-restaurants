import type { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";

import { monthRange, weeksRange } from "@/features/staff/browse";
import { staffDaysQuery, staffServiceQuery } from "@/features/staff/staff-service-query";
import { TEST_NOW } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { aristideService, itemsService, menuService } from "@/test/services";
import { fillStaffDays, sessionCache } from "@/test/session";
import { itemsStaffService, planningDays, staffService } from "@/test/staff-services";
import { badTapAreas, pageOverflowX } from "@/test/touch";

// The loaders read « today » (Monday 5 October 2026) from the clock.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

const PEDAGOGIQUE_6 =
  "mardi 6 octobre 2026, Restaurant Pédagogique : 22 / 30 réservés, suivi par vous";
const ARISTIDE_6 = "mardi 6 octobre 2026, Aristide : plats à emporter, 3 commandes";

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
  const ARISTIDE_NEXT = `Prochain service : ${ARISTIDE_6}`;
  const PEDAGOGIQUE_NEXT = `Prochain service : ${PEDAGOGIQUE_6}`;

  it.each([
    ["the list", "/staff"],
    ["the month", "/staff?view=month"],
  ])(
    "shows both restaurants of the next date under it, in %s, each a link to its page",
    async (_, url) => {
      const { screen, router } = await renderRoute(url, staffPlanning());
      const card = screen.getByRole("main").getByRole("region", { name: "Prochains services" });
      await expect.element(card.getByText("mardi 6 octobre 2026", { exact: true })).toBeVisible();
      await expect.element(card.getByRole("link")).toHaveLength(2);
      await expect.element(card.getByRole("link").nth(0)).toHaveAccessibleName(ARISTIDE_NEXT);
      await expect.element(card.getByRole("link").nth(1)).toHaveAccessibleName(PEDAGOGIQUE_NEXT);
      await expect.element(card.getByText("Suivi", { exact: true })).toBeVisible();
      // The Restaurant Pédagogique of that date is followed: no second card.
      await expect
        .element(screen.getByRole("link", { name: /^Votre prochain jour suivi/u }))
        .not.toBeInTheDocument();
      await card.getByRole("link", { name: PEDAGOGIQUE_NEXT }).click();
      await expect.poll(() => router.state.location.pathname).toBe("/staff/pedagogique/2026-10-06");
    },
  );

  it("stays the same whatever the filters leave of the planning", async () => {
    const { screen } = await renderRoute("/staff?days=mine&at=aristide", staffPlanning());
    const card = screen.getByRole("region", { name: "Prochains services" });
    await expect.element(card.getByRole("link", { name: PEDAGOGIQUE_NEXT })).toBeVisible();
    await expect.element(card.getByRole("link", { name: ARISTIDE_NEXT })).toBeVisible();
  });

  it("is one link when one restaurant opens the next date, a takeaway day with its orders", async () => {
    const days = planningDays().filter((day) => day.restaurant === "aristide");
    const { screen } = await renderRoute("/staff", fillStaffDays(sessionCache("staff"), days));
    const card = screen.getByRole("region", { name: "Prochain service" });
    await expect.element(card.getByRole("link")).toHaveLength(1);
    await expect.element(card.getByRole("link")).toHaveAccessibleName(ARISTIDE_NEXT);
    await expect.element(card.getByText("À emporter · 3 commandes")).toBeVisible();
  });

  it("is not there when no published day is coming", async () => {
    const days = planningDays().filter((day) => day.date < "2026-10-06" || day.status === "draft");
    const { screen } = await renderRoute("/staff", fillStaffDays(sessionCache("staff"), days));
    await expect.element(screen.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
    await expect
      .element(screen.getByRole("region", { name: /^Prochains? services?$/u }))
      .not.toBeInTheDocument();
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
          .getByRole("link", { name: "Liste" }),
      )
      .toHaveAttribute("aria-current", "true");
    const tuesday = screen.getByRole("listitem").filter({ hasText: "mardi 6 octobre 2026" });
    await expect.element(tuesday.getByRole("link")).toHaveLength(2);
    await expect.element(tuesday.getByRole("link").nth(0)).toHaveAccessibleName(ARISTIDE_6);
    await expect.element(tuesday.getByRole("link").nth(1)).toHaveAccessibleName(PEDAGOGIQUE_6);
    await expect.element(tuesday.getByText("À emporter · 3 commandes")).toBeVisible();
    // A takeaway draft counts what it still lacks, its dishes, not orders it cannot take yet.
    const friday = screen.getByRole("listitem").filter({ hasText: "vendredi 9 octobre 2026" });
    await expect.element(friday.getByText("À emporter · aucun plat")).toBeVisible();

    // An empty coming weekday offers each restaurant, nothing else.
    const thursday = screen.getByRole("listitem").filter({ hasText: "jeudi 8 octobre 2026" });
    await expect.element(thursday.getByRole("link")).toHaveLength(2);
    await expect
      .element(thursday.getByRole("link").nth(0))
      .toHaveAccessibleName("Créer un jour Aristide le jeudi 8 octobre 2026");
    await expect.element(thursday.getByRole("link").nth(0)).toHaveTextContent("+ Aristide");
    await expect
      .element(thursday.getByRole("link").nth(1))
      .toHaveAccessibleName("Créer un jour Restaurant Pédagogique le jeudi 8 octobre 2026");
    await expect.element(thursday.getByText("Rien de prévu")).not.toBeInTheDocument();
    await thursday
      .getByRole("link", { name: "Créer un jour Aristide le jeudi 8 octobre 2026" })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/open");
    expect(router.state.location.search).toEqual({ restaurant: "aristide", date: "2026-10-08" });
  });

  it("offers only the restaurant the filter leaves on an empty coming date", async () => {
    const { screen } = await renderRoute("/staff?at=pedagogique", staffPlanning());
    const thursday = screen.getByRole("listitem").filter({ hasText: "jeudi 8 octobre 2026" });
    await expect.element(thursday.getByRole("link")).toHaveLength(1);
    await expect
      .element(thursday.getByRole("link"))
      .toHaveAccessibleName("Créer un jour Restaurant Pédagogique le jeudi 8 octobre 2026");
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
      .element(screen.getByRole("link", { name: "Liste", exact: true }))
      .toHaveAttribute("aria-current", "true");
    await expect
      .element(screen.getByRole("heading", { level: 2, name: /^Semaine du 5 octobre/u }))
      .toBeVisible();
    expect(router.state.location.search).toEqual({});
  });
});

describe("the planning, as a list, opened on today", () => {
  const WEDNESDAY = Date.parse("2026-10-07T07:30:00.000Z");

  /** `staffPlanning`, read on Wednesday 7 October: the coming days from that date. */
  function onWednesday(): QueryClient {
    const cache = staffPlanning();
    cache.setQueryData(
      staffDaysQuery("2026-10-07").queryKey,
      planningDays().filter((day) => day.date >= "2026-10-07"),
    );
    return cache;
  }

  it("folds the past dates of this week into one line, which unfolds them", async () => {
    vi.setSystemTime(WEDNESDAY);
    // The weeks of the list are the same from Monday to Sunday.
    expect(weeksRange({}, "2026-10-07")).toEqual(weeksRange({}, "2026-10-05"));
    const { screen, router } = await renderRoute("/staff", onWednesday());
    const main = screen.getByRole("main");
    const folded = main.getByRole("link", { name: "2 jours passés cette semaine" });
    await expect.element(folded).toBeVisible();
    await expect
      .element(main.getByRole("listitem").filter({ hasText: "lundi 5 octobre 2026" }))
      .not.toBeInTheDocument();
    await expect
      .element(main.getByRole("listitem").filter({ hasText: "mercredi 7 octobre 2026" }))
      .toBeVisible();
    await folded.click();
    await expect.poll(() => router.state.location.search).toEqual({ from: "2026-10-05" });
    await expect
      .element(main.getByRole("listitem").filter({ hasText: "lundi 5 octobre 2026" }))
      .toBeVisible();
    await expect.element(folded).not.toBeInTheDocument();
  });

  it("folds nothing on a Monday", async () => {
    const { screen } = await renderRoute("/staff", staffPlanning());
    await expect
      .element(screen.getByRole("link", { name: /passés? cette semaine$/u }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("listitem").filter({ hasText: "lundi 5 octobre 2026" }))
      .toBeVisible();
  });

  it("shows a week with nothing planned as one row, which creates a day on its Monday", async () => {
    const { screen, router } = await renderRoute("/staff", staffPlanning());
    const main = screen.getByRole("main");
    // From 19 October to 15 November, nothing is planned.
    await expect.element(main.getByText("Rien de prévu cette semaine")).toHaveLength(4);
    await expect
      .element(main.getByRole("listitem").filter({ hasText: "lundi 19 octobre 2026" }))
      .not.toBeInTheDocument();
    const links = main.getByRole("link", { name: /^Créer un jour .* le lundi 19 octobre 2026$/u });
    await expect.element(links).toHaveLength(2);
    await expect
      .element(links.nth(0))
      .toHaveAccessibleName("Créer un jour Aristide le lundi 19 octobre 2026");
    await expect.element(links.nth(1)).toHaveTextContent("+ Restaurant Pédagogique");
    await links.nth(1).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/open");
    expect(router.state.location.search).toEqual({ restaurant: "pedagogique", date: "2026-10-19" });
  });

  it("keeps the weeks without a followed day in words with « Mes jours »", async () => {
    const { screen } = await renderRoute("/staff?days=mine", staffPlanning());
    await expect.element(screen.getByText("Rien de prévu cette semaine")).not.toBeInTheDocument();
    await expect.element(screen.getByText("Aucun jour suivi cette semaine.").first()).toBeVisible();
  });

  it("offers the restaurant missing from a date, prefilled in the form", async () => {
    const { screen, router } = await renderRoute("/staff", staffPlanning());
    const main = screen.getByRole("main");
    const wednesday = main.getByRole("listitem").filter({ hasText: "mercredi 7 octobre 2026" });
    const add = wednesday.getByRole("link", {
      name: "Créer un jour Restaurant Pédagogique le mercredi 7 octobre 2026",
    });
    await expect.element(add).toHaveTextContent("+ Restaurant Pédagogique");
    // Both restaurants open on Tuesday 6; a past date offers nothing.
    const tuesday = main.getByRole("listitem").filter({ hasText: "mardi 6 octobre 2026" });
    await expect
      .element(tuesday.getByRole("link", { name: /^Créer un jour/u }))
      .not.toBeInTheDocument();
    await add.click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/open");
    expect(router.state.location.search).toEqual({ restaurant: "pedagogique", date: "2026-10-07" });
    await expect
      .element(screen.getByRole("radio", { name: "Restaurant Pédagogique" }))
      .toBeChecked();
  });

  it.each([
    ["« Mes jours »", "/staff?days=mine"],
    ["the restaurant that opens", "/staff?at=aristide"],
  ])("offers no other restaurant with %s", async (_, url) => {
    const { screen } = await renderRoute(url, staffPlanning());
    await expect
      .element(screen.getByRole("link", { name: /^Créer un jour Restaurant Pédagogique le/u }))
      .not.toBeInTheDocument();
  });
});

describe("the planning, as a month", () => {
  it("switches to the month, keeping the filters, under the same title", async () => {
    const { screen, router } = await renderRoute("/staff?at=aristide", staffPlanning());
    await screen.getByRole("link", { name: "Mois", exact: true }).click();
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
        "mardi 6 octobre 2026 : Aristide à emporter, 3 commandes ; Restaurant Pédagogique 22 / 30 réservés, suivi par vous",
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
      .element(week.getByRole("link", { name: "Créer un jour Aristide le jeudi 8 octobre 2026" }))
      .toBeVisible();
  });

  it("says « Rien de prévu » on an empty past date of the week, without a link", async () => {
    const { screen } = await renderRoute("/staff?view=month&on=2026-10-02", staffPlanning());
    const week = screen.getByRole("region", { name: "Semaine du 28 septembre" });
    const friday = week.getByRole("listitem").filter({ hasText: "vendredi 2 octobre 2026" });
    await expect.element(friday.getByText("Rien de prévu")).toBeVisible();
    await expect.element(friday.getByRole("link")).not.toBeInTheDocument();
  });

  it("offers the restaurant missing from a date of the week", async () => {
    const { screen } = await renderRoute("/staff?view=month&on=2026-10-07", staffPlanning());
    const week = screen.getByRole("region", { name: "Semaine du 5 octobre" });
    await expect
      .element(
        week.getByRole("link", {
          name: "Créer un jour Restaurant Pédagogique le mercredi 7 octobre 2026",
        }),
      )
      .toBeVisible();
  });

  it.each([
    ["first, right under the grid, on a phone", 390, 844, true],
    ["in date order beside the grid on a wide screen", 1280, 900, false],
  ])("shows the picked date %s", async (_, width, height, first) => {
    await page.viewport(width, height);
    const { screen } = await renderRoute("/staff?view=month&on=2026-10-08", staffPlanning());
    const week = screen.getByRole("region", { name: "Semaine du 5 octobre" });
    const picked = week.getByRole("listitem").filter({ hasText: "jeudi 8 octobre 2026" });
    await expect.element(picked).toHaveAttribute("aria-current", "date");
    const monday = week.getByRole("listitem").filter({ hasText: "lundi 5 octobre 2026" });
    const top = (locator: typeof picked) => locator.element().getBoundingClientRect().top;
    expect(top(picked) < top(monday)).toBe(first);
    // One row per date: the picked one is not repeated.
    await expect.element(week.getByRole("listitem")).toHaveLength(5);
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
      .element(tuesday.getByRole("link").nth(0).getByText("3 commandes", { exact: true }))
      .toBeVisible();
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

  it.each([
    [
      "a slim line above the days, and both restaurants of a date one under the other",
      390,
      844,
      { above: true, beside: false, stacked: true, sideBySide: false },
    ],
    [
      "a narrow cell beside the days, and both restaurants of a date side by side",
      1280,
      900,
      { above: false, beside: true, stacked: false, sideBySide: true },
    ],
  ])("puts the way back to the planning on %s", async (_, width, height, layout) => {
    await page.viewport(width, height);
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", staffPlanning());
    const strip = screen.getByRole("navigation", { name: "Jours proches" });
    const rect = (locator: ReturnType<typeof strip.getByRole>) =>
      locator.element().getBoundingClientRect();
    const planning = rect(strip.getByRole("link", { name: "Planning" }));
    const list = strip.getByRole("list");
    const tuesday = strip.getByRole("listitem").filter({ hasText: /^mar\. 6 oct\./iu });
    const aristide = rect(tuesday.getByRole("link").nth(0));
    const pedagogique = rect(tuesday.getByRole("link").nth(1));
    expect({
      above: planning.bottom <= rect(list).top,
      beside: planning.right <= rect(list).left,
      stacked: pedagogique.top >= aristide.bottom - 1,
      sideBySide: pedagogique.top === aristide.top && pedagogique.left >= aristide.right - 1,
    }).toEqual(layout);
    // Opened on the day shown, its link whole in view.
    await expect
      .poll(() => {
        const shown = rect(strip.getByRole("link", { name: PEDAGOGIQUE_6 }));
        return shown.left >= rect(list).left && shown.right <= rect(list).right;
      })
      .toBe(true);
  });

  // Headless Chromium hides scrollbars: a classic one, which takes its height from the strip, is played by items
  // squeezed to a few pixels.
  it.each([
    ["at phone width", 390, 844, false],
    ["at desktop width", 1280, 900, false],
    ["with its items squeezed", 1280, 900, true],
  ])("keeps every card whole %s", async (_, width, height, squeezed) => {
    await page.viewport(width, height);
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", staffPlanning());
    const strip = screen.getByRole("navigation", { name: "Jours proches" });
    await expect.element(strip.getByRole("link", { name: PEDAGOGIQUE_6 })).toBeInTheDocument();
    if (squeezed) {
      for (const item of strip.getByRole("listitem").elements()) item.style.height = "1px";
    }
    const cut = strip
      .getByRole("listitem")
      .getByRole("link")
      .elements()
      .flatMap((link) => {
        const card = link.parentElement?.getBoundingClientRect();
        const lines = [link, ...link.querySelectorAll("span")].map((part) =>
          part.getBoundingClientRect(),
        );
        return card === undefined || lines.every((line) => line.bottom <= card.bottom)
          ? []
          : [link.getAttribute("aria-label")];
      });
    expect(cut).toEqual([]);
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
      .element(screen.getByRole("link", { name: "Mes jours" }))
      .toHaveAttribute("aria-current", "true");
  });
});

describe("the strip of a day page, under a finger", () => {
  beforeEach(async () => {
    await page.viewport(390, 844);
  });

  afterEach(() => {
    document.body.style.minHeight = "";
  });

  /** The day page of the Restaurant Pédagogique on Tuesday 6 October, the pages of the 7th and 14th filled too. */
  async function phoneStrip() {
    const cache = staffPlanning();
    cache.setQueryData(
      staffServiceQuery("aristide", "2026-10-07").queryKey,
      staffService(aristideService()),
    );
    cache.setQueryData(
      staffServiceQuery("pedagogique", "2026-10-14").queryKey,
      staffService(menuService(30, "2026-10-14")),
    );
    const rendered = await renderRoute("/staff/pedagogique/2026-10-06", cache);
    const strip = rendered.screen.getByRole("navigation", { name: "Jours proches" });
    await expect.element(strip.getByRole("link", { name: PEDAGOGIQUE_6 })).toBeInTheDocument();
    const list = strip.getByRole("list").element();
    if (!(list instanceof HTMLElement)) throw new Error("The strip has no list");
    // Taller than the screen, so that the page can scroll under the strip.
    document.body.style.minHeight = "3000px";
    return { ...rendered, strip, list };
  }

  const frame = () =>
    new Promise((resolve) => {
      requestAnimationFrame(resolve);
    });

  it("gives each of its links a tap area of at least 44 px that no neighbour takes", async () => {
    const { strip } = await phoneStrip();
    expect(badTapAreas(strip.element())).toEqual([]);
    expect(pageOverflowX()).toBe(0);
  });

  it("makes the whole of each card a link: a card one restaurant tall beside a stacked one too", async () => {
    const { strip } = await phoneStrip();
    const dead = strip
      .getByRole("listitem")
      .elements()
      .flatMap((item) => {
        const card = item.querySelector("a")?.parentElement;
        if (card === null || card === undefined) return [];
        card.scrollIntoView({ inline: "center", block: "center", behavior: "instant" });
        const box = card.getBoundingClientRect();
        const missed: string[] = [];
        for (let y = box.top + 3; y < box.bottom - 3; y += 6) {
          const hit = document.elementFromPoint(box.left + box.width / 2, y)?.closest("a");
          if (hit === null || hit === undefined || !card.contains(hit)) {
            missed.push(`${item.textContent} at ${Math.round(y - box.top)} px`);
            break;
          }
        }
        return missed;
      });
    expect(dead).toEqual([]);
  });

  it("scrolls sideways only, without snapping, and keeps a swipe at its ends from going back a page", async () => {
    const { list } = await phoneStrip();
    const style = getComputedStyle(list);
    expect({
      overflowY: style.overflowY,
      snap: style.scrollSnapType,
      overscroll: style.overscrollBehaviorX,
    }).toEqual({ overflowY: "hidden", snap: "none", overscroll: "contain" });
    list.scrollTop = 20;
    expect(list.scrollTop).toBe(0);
  });

  it("stays where it was left, also when the page renders again", async () => {
    const { list, queryClient } = await phoneStrip();
    const left = list.scrollLeft + 75;
    list.scrollTo({ left, behavior: "instant" });
    await new Promise((resolve) => {
      setTimeout(resolve, 400);
    });
    expect(list.scrollLeft).toBe(left);
    // New data, the same days: the list renders again.
    for (const query of queryClient.getQueryCache().getAll()) {
      queryClient.setQueryData(query.queryKey, structuredClone(query.state.data));
    }
    await frame();
    await frame();
    expect(list.scrollLeft).toBe(left);
  });

  it("brings a day opened from elsewhere whole into view, moving the strip and never the page", async () => {
    const { list, router, strip } = await phoneStrip();
    window.scrollTo({ top: list.getBoundingClientRect().top + 40, behavior: "instant" });
    const pageTop = window.scrollY;
    await router.navigate({
      to: "/staff/$restaurant/$date",
      params: { restaurant: "pedagogique", date: "2026-10-14" },
      resetScroll: false,
    });
    const shown = strip.getByRole("link", { name: /^mercredi 14 octobre 2026/u });
    await expect.element(shown).toHaveAttribute("aria-current", "page");
    const box = shown.element().getBoundingClientRect();
    const view = list.getBoundingClientRect();
    expect(box.left >= view.left && box.right <= view.right).toBe(true);
    expect(window.scrollY).toBe(pageTop);
  });

  it("does not move under the finger when the day tapped already shows whole", async () => {
    const { list, router, strip } = await phoneStrip();
    const seventh = strip.getByRole("link", { name: /^mercredi 7 octobre 2026, Aristide/u });
    seventh.element().scrollIntoView({ inline: "center", behavior: "instant" });
    const left = list.scrollLeft;
    seventh.element().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await expect.poll(() => router.state.location.pathname).toBe("/staff/aristide/2026-10-07");
    await expect.element(seventh).toHaveAttribute("aria-current", "page");
    await frame();
    expect(list.scrollLeft).toBe(left);
  });

  it("opens another day at the top of the page at once, without animating the way up", async () => {
    const { router, strip } = await phoneStrip();
    window.scrollTo({ top: 60, behavior: "instant" });
    const tops: number[] = [];
    let sampling = true;
    const sample = () => {
      tops.push(window.scrollY);
      if (sampling) requestAnimationFrame(sample);
    };
    sample();
    strip
      .getByRole("link", { name: /^mercredi 7 octobre 2026, Aristide/u })
      .element()
      .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await expect.poll(() => router.state.location.pathname).toBe("/staff/aristide/2026-10-07");
    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
    sampling = false;
    expect(new Set(tops)).toEqual(new Set([60, 0]));
  });
});
