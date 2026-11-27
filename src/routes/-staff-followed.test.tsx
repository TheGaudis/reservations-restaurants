import type { QueryClient } from "@tanstack/react-query";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MenuService } from "@/features/services/services-query";
import { staffServiceQuery } from "@/features/staff/staff-service-query";
import { TEST_NOW } from "@/test/clock";
import { mockMutations } from "@/test/mutations";
import { renderRoute } from "@/test/render";
import { aristideService, menuService } from "@/test/services";
import { fillStaffDays, sessionCache } from "@/test/session";
import { followedBy, STAFF_ME, staffDay, staffService } from "@/test/staff-services";

// The loaders read « today » from the clock.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

const PEDAGOGIQUE = menuService(22, "2026-10-06");
const ARISTIDE = aristideService();
const LATER = menuService(30, "2026-10-08");

/**
 * Staff signed in, three coming days: the Restaurant Pédagogique on 6 and 8 October, Aristide on 7 October. The
 * account follows the days of `followed`; each day's staff page is filled, Florian Durand opened them.
 */
function staffFollowing(followed: MenuService[]): QueryClient {
  const services = [PEDAGOGIQUE, ARISTIDE, LATER];
  const cache = sessionCache("staff", services);
  const follows = (service: MenuService) => followed.includes(service);
  fillStaffDays(
    cache,
    services.map((service) =>
      staffDay(service, { following: follows(service), openerName: "Florian Durand" }),
    ),
  );
  for (const service of services) {
    cache.setQueryData(
      staffServiceQuery(service.restaurant, service.date).queryKey,
      followedBy(
        staffService(service),
        follows(service)
          ? ["florian.durand@lycee.example", "staff@example.test"]
          : ["florian.durand@lycee.example"],
        "Florian Durand",
      ),
    );
  }
  return cache;
}

describe("followed days in the staff area", () => {
  it("opens /staff on the next day the account follows, marked in the strip", async () => {
    const { screen } = await renderRoute("/staff", staffFollowing([ARISTIDE]));
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("heading", { level: 1, name: "mercredi 7 octobre 2026" }))
      .toBeVisible();
    await expect.element(main.getByText("Prochain jour suivi · Aristide")).toBeVisible();
    const strip = screen.getByRole("navigation", { name: "Jours proches" });
    const followed = strip.getByRole("link", {
      name: "mercredi 7 octobre 2026, Aristide : 3 / 30 réservés, suivi par vous",
    });
    await expect.element(followed).toHaveAttribute("aria-current", "page");
    await expect.element(followed.getByText("Suivi", { exact: true })).toBeVisible();
  });

  it("opens /staff on the next day when the account follows none", async () => {
    const { screen } = await renderRoute("/staff", staffFollowing([]));
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" }))
      .toBeVisible();
    await expect
      .element(screen.getByText("Prochain service · Restaurant Pédagogique"))
      .toBeVisible();
  });

  it("filters the strip on « Mes jours » and keeps the filter from day to day", async () => {
    const { screen, router } = await renderRoute("/staff", staffFollowing([ARISTIDE, LATER]));
    await screen.getByRole("button", { name: "Mes jours" }).click();
    await expect.poll(() => router.state.location.search).toEqual({ days: "mine" });
    const strip = screen.getByRole("navigation", { name: "Jours proches" });
    await expect.element(strip.getByRole("link", { name: /2026/u })).toHaveLength(2);
    await strip.getByRole("link", { name: /jeudi 8 octobre 2026/u }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/pedagogique/2026-10-08");
    expect(router.state.location.search).toEqual({ days: "mine" });
    await expect
      .element(screen.getByRole("button", { name: "Mes jours" }))
      .toHaveAttribute("aria-pressed", "true");
  });

  it("filters on a restaurant, and opens /staff on its next day", async () => {
    const { screen, router } = await renderRoute("/staff", staffFollowing([ARISTIDE]));
    await screen
      .getByRole("group", { name: "Restaurant" })
      .getByRole("button", { name: "Restaurant Pédagogique" })
      .click();
    await expect.poll(() => router.state.location.search).toEqual({ at: "pedagogique" });
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" }))
      .toBeVisible();
    const strip = screen.getByRole("navigation", { name: "Jours proches" });
    await expect.element(strip.getByRole("link", { name: /2026/u })).toHaveLength(2);
  });

  it("says when the account follows no coming day, with a way back to every day", async () => {
    const { screen, router } = await renderRoute("/staff?days=mine", staffFollowing([]));
    await expect
      .element(screen.getByText("Aucun jour suivi sur ces quatre semaines."))
      .toBeVisible();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Aucun service à venir" }))
      .toBeVisible();
    await screen.getByRole("link", { name: "Voir tous les jours" }).click();
    await expect.poll(() => router.state.location.search).toEqual({});
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" }))
      .toBeVisible();
  });

  it("ignores a filter it does not know", async () => {
    const { screen } = await renderRoute("/staff?days=all&at=ailleurs", staffFollowing([]));
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" }))
      .toBeVisible();
    await expect
      .element(
        screen
          .getByRole("navigation", { name: "Jours proches" })
          .getByRole("link", { name: /2026/u }),
      )
      .toHaveLength(3);
  });
});

describe("who follows a day, on its staff page", () => {
  const page = "/staff/pedagogique/2026-10-06";

  it("names who opened the day and who follows it", async () => {
    const { screen } = await renderRoute(page, staffFollowing([PEDAGOGIQUE]));
    await expect.element(screen.getByText("Ouvert par Florian Durand")).toBeVisible();
    await expect
      .element(screen.getByText("Suivi par Camille Martin et Florian Durand"))
      .toBeVisible();
  });

  it("follows the day for the account", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute(page, staffFollowing([]));
    await screen.getByRole("button", { name: "Suivre ce jour" }).click();
    await expect
      .poll(() => calls)
      .toEqual([["services:follow", { serviceId: PEDAGOGIQUE.id, accountId: STAFF_ME }]]);
  });

  it("stops following the day", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute(page, staffFollowing([PEDAGOGIQUE]));
    await screen.getByRole("button", { name: "Ne plus suivre" }).click();
    await expect
      .poll(() => calls)
      .toEqual([["services:unfollow", { serviceId: PEDAGOGIQUE.id, accountId: STAFF_ME }]]);
  });

  it("adds a colleague and removes another, told apart by their address", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute(page, staffFollowing([]));
    await screen.getByText("Ajouter ou retirer un collègue").click();
    await expect.element(screen.getByText("z.petit@lycee.example")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Ajouter Camille Martin au suivi du jour" }))
      .not.toBeInTheDocument();
    await screen
      .getByRole("listitem")
      .filter({ hasText: "zoe.petit@lycee.example" })
      .getByRole("button", { name: "Ajouter Zoé Petit au suivi du jour" })
      .click();
    await screen.getByRole("button", { name: "Retirer Florian Durand du suivi du jour" }).click();
    await expect.poll(() => calls).toHaveLength(2);
    expect(calls[0]?.[0]).toBe("services:follow");
    expect(calls[1]).toEqual([
      "services:unfollow",
      { serviceId: PEDAGOGIQUE.id, accountId: "account-florian" },
    ]);
  });

  it("shows a refusal of the server as a message", async () => {
    mockMutations(() => {
      throw new ConvexError({ code: "notStaff" });
    });
    const { screen } = await renderRoute(page, staffFollowing([]));
    await screen.getByText("Ajouter ou retirer un collègue").click();
    await screen
      .getByRole("listitem")
      .filter({ hasText: "zoe.petit@lycee.example" })
      .getByRole("button")
      .click();
    await expect
      .element(screen.getByText("Ce compte ne fait plus partie de l'équipe.").first())
      .toBeVisible();
  });
});
