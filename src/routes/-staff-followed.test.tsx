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
  it("pins the next day the account follows beside the next service, and marks it in the strip of its page", async () => {
    const { screen, router } = await renderRoute("/staff", staffFollowing([ARISTIDE]));
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("region", { name: "Prochain service" }).getByRole("link"))
      .toHaveAccessibleName(
        "Prochain service : mardi 6 octobre 2026, Restaurant Pédagogique : 22 / 30 réservés",
      );
    const card = main.getByRole("link", { name: /^Votre prochain jour suivi/u });
    await expect
      .element(card)
      .toHaveAccessibleName(
        "Votre prochain jour suivi : mercredi 7 octobre 2026, Aristide : 3 / 30 réservés, suivi par vous",
      );
    await card.click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/aristide/2026-10-07");
    await expect.element(screen.getByText("Aristide", { exact: true }).first()).toBeVisible();
    const strip = screen.getByRole("navigation", { name: "Jours proches" });
    const followed = strip.getByRole("link", {
      name: "mercredi 7 octobre 2026, Aristide : 3 / 30 réservés, suivi par vous",
    });
    await expect.element(followed).toHaveAttribute("aria-current", "page");
    await expect.element(followed.getByText("Suivi", { exact: true })).toBeVisible();
  });

  it("pins the next service alone when the account follows none", async () => {
    const { screen } = await renderRoute("/staff", staffFollowing([]));
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("region", { name: "Prochain service" }).getByRole("link"))
      .toHaveAccessibleName(
        "Prochain service : mardi 6 octobre 2026, Restaurant Pédagogique : 22 / 30 réservés",
      );
    await expect
      .element(main.getByRole("link", { name: /^Votre prochain jour suivi/u }))
      .not.toBeInTheDocument();
  });

  it("pins one card, marked « Suivi », when the next service is followed", async () => {
    const { screen } = await renderRoute("/staff", staffFollowing([PEDAGOGIQUE, LATER]));
    const main = screen.getByRole("main");
    const next = main.getByRole("region", { name: "Prochain service" });
    await expect
      .element(next.getByRole("link"))
      .toHaveAccessibleName(
        "Prochain service : mardi 6 octobre 2026, Restaurant Pédagogique : 22 / 30 réservés, suivi par vous",
      );
    await expect.element(next.getByText("Suivi", { exact: true })).toBeVisible();
    await expect
      .element(main.getByRole("link", { name: /^Votre prochain jour suivi/u }))
      .not.toBeInTheDocument();
  });

  it("filters the planning on « Mes jours », and keeps the filter on the way to a day and back", async () => {
    const { screen, router } = await renderRoute("/staff", staffFollowing([ARISTIDE, LATER]));
    await screen.getByRole("button", { name: "Mes jours" }).click();
    await expect.poll(() => router.state.location.search).toEqual({ days: "mine" });
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("link", { name: /^\S+ \d+ octobre 2026, /u }))
      .toHaveLength(2);
    await main.getByRole("link", { name: /^jeudi 8 octobre 2026/u }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/pedagogique/2026-10-08");
    expect(router.state.location.search).toEqual({ days: "mine" });
    await screen
      .getByRole("navigation", { name: "Jours proches" })
      .getByRole("link", { name: "Planning" })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff");
    await expect
      .element(screen.getByRole("button", { name: "Mes jours" }))
      .toHaveAttribute("aria-pressed", "true");
  });

  it("filters the planning on a restaurant", async () => {
    const { screen, router } = await renderRoute("/staff", staffFollowing([ARISTIDE]));
    await screen
      .getByRole("group", { name: "Restaurant" })
      .getByRole("button", { name: "Restaurant Pédagogique" })
      .click();
    await expect.poll(() => router.state.location.search).toEqual({ at: "pedagogique" });
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("link", { name: /^\S+ \d+ octobre 2026, /u }))
      .toHaveLength(2);
  });

  it("ignores a filter it does not know", async () => {
    const { screen } = await renderRoute("/staff?days=all&at=ailleurs", staffFollowing([]));
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("link", { name: /^\S+ \d+ octobre 2026, /u }))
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
