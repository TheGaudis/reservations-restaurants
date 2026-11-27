import { ConvexReactClient } from "convex/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

import { serviceQuery, type Service } from "@/features/services/services-query";
import { meQuery } from "@/features/session/me";
import { myBooking } from "@/test/bookings";
import { TEST_NOW, TODAY } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { aristideService, itemsService, menuService } from "@/test/services";
import { fillService, patchMe, sessionCache } from "@/test/session";

// The loaders read « today » and « now » from the clock.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

const cancelled = (service: Service): Service => ({ ...service, status: "cancelled" });

describe("home page", () => {
  it("presents the site to a visitor, above the services", async () => {
    const { screen } = await renderRoute("/", sessionCache(null));
    const main = screen.getByRole("main");
    await expect.element(main.getByRole("img", { name: "Lycée Aristide Briand" })).toBeVisible();
    await expect.element(main.getByText("Lycée professionnel Aristide Briand")).toBeVisible();
    await expect.element(main.getByText("Réservations des restaurants pédagogiques")).toBeVisible();
    // Each restaurant in a line, with the words an admin wrote, in the order of the agenda.
    const lines = main
      .getByRole("listitem")
      .filter({ hasText: /^(Aristide|Restaurant Pédagogique) / });
    await expect
      .element(lines.first())
      .toHaveTextContent(
        "Aristide Selon les jours, un menu servi sur place ou des plats à emporter.",
      );
    await expect
      .element(lines.nth(1))
      .toHaveTextContent(
        "Restaurant Pédagogique Un menu servi à table, réservé par nombre de couverts.",
      );
    // No section about them under the agenda, and no page of their own.
    await expect
      .element(main.getByRole("heading", { name: "Les restaurants" }))
      .not.toBeInTheDocument();
    await expect.element(lines.first().getByRole("link")).not.toBeInTheDocument();
  });

  it("does not present the site again to a signed-in account", async () => {
    const { screen } = await renderRoute("/", sessionCache("user"));
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Réservations" }))
      .toBeInTheDocument();
    await expect
      .element(screen.getByText("Réservations des restaurants pédagogiques"))
      .not.toBeInTheDocument();
    await expect.element(screen.getByText(/^Un menu servi à table/u)).not.toBeInTheDocument();
  });

  it("lists the open services by week and date, one row per restaurant, with what one needs to decide", async () => {
    const hidden = cancelled(menuService(3, "2026-10-08"));
    const cache = sessionCache(null, [menuService(), aristideService(), hidden]);
    const { screen } = await renderRoute("/", cache);
    const agenda = screen.getByRole("region", { name: "Prochains services" });
    await expect
      .element(agenda.getByRole("heading", { level: 3, name: "Cette semaine" }))
      .toBeVisible();
    await expect
      .element(agenda.getByRole("heading", { level: 4, name: "Demain mar. 6 oct." }))
      .toBeVisible();
    await expect
      .element(agenda.getByRole("heading", { level: 4, name: "mercredi 7 octobre" }))
      .toBeVisible();
    // The cancelled service is not listed.
    await expect.element(agenda.getByRole("heading", { level: 4 })).toHaveLength(2);

    const menu = agenda.getByRole("link", {
      name: "mardi 6 octobre, Restaurant Pédagogique, sur place : réserver",
    });
    await expect.element(menu.getByText("Restaurant Pédagogique")).toBeVisible();
    await expect.element(menu.getByText("Sur place")).toBeVisible();
    await expect.element(menu.getByText("Automne")).toBeVisible();
    await expect
      .element(menu.getByText("Velouté de potimarron, suprême de volaille, tarte fine"))
      .toBeVisible();
    // A visitor has no tier: the three prices, each named.
    await expect.element(menu.getByText(/^Élève4,95\s€$/u)).toBeVisible();
    await expect.element(menu.getByText(/^Personnel6,10\s€$/u)).toBeVisible();
    await expect.element(menu.getByText(/^Extérieur9,90\s€$/u)).toBeVisible();
    // Fewer than half the seats left: stressed.
    await expect.element(menu.getByText("8 places restantes")).toHaveAttribute("data-few");
    await expect.element(menu.getByText(/^Jusqu'à 10\sh\s00 le jour même$/u)).toBeVisible();
    await expect.element(menu.getByText("Réserver")).toBeVisible();
    // Read after the name of the row.
    await expect.element(menu).toHaveAccessibleDescription(/^Automne Velouté de potimarron/u);

    const aristide = agenda.getByRole("link", {
      name: "mercredi 7 octobre, Aristide, sur place : réserver",
    });
    await expect.element(aristide).toBeVisible();
    // Most seats are free: counted all the same, without stress.
    await expect.element(aristide.getByText("27 places restantes")).not.toHaveAttribute("data-few");
  });

  it("shows the price of the account's tier, and only that one", async () => {
    const { screen } = await renderRoute("/", sessionCache("user", [menuService()]));
    const row = screen.getByRole("link", { name: /^mardi 6 octobre, Restaurant Pédagogique/u });
    await expect.element(row.getByText(/^4,95\s€$/u)).toBeVisible();
    await expect.element(row.getByText(/6,10|9,90|Élève/u)).not.toBeInTheDocument();
  });

  it("names a week after its Monday from two weeks on, and a date without its year", async () => {
    const later = menuService(3, "2026-12-01");
    const { screen } = await renderRoute("/", sessionCache(null, [later]));
    await expect
      .element(screen.getByRole("heading", { level: 3, name: "Semaine du 30 nov." }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("heading", { level: 4, name: "mardi 1er décembre" }))
      .toBeVisible();
  });

  it("folds each later month into one line, which unfolds it in the URL", async () => {
    const later = menuService(3, "2026-12-01");
    const services = [menuService(), aristideService(), itemsService(), later];
    const { screen, router } = await renderRoute("/", sessionCache(null, services));
    const december = screen.getByRole("link", {
      name: "Décembre 2026 1 service, le 1er déc. Afficher",
    });
    await expect.element(december).toHaveAttribute("aria-expanded", "false");
    const row = screen.getByRole("link", { name: /^mardi 1er décembre, Restaurant Pédagogique/u });
    await expect.element(row).not.toBeInTheDocument();

    await december.click();
    await expect
      .poll(() => router.state.location.searchStr)
      .toBe(`?months=${encodeURIComponent(JSON.stringify(["2026-12"]))}`);
    await expect.element(row).toBeVisible();
    const fold = screen.getByRole("link", { name: /^Décembre 2026 .* Replier$/u });
    await expect.element(fold).toHaveAttribute("aria-expanded", "true");

    // The filter keeps the month unfolded.
    const filter = screen.getByRole("group", { name: "Restaurant affiché" });
    await filter.getByRole("link", { name: "Aristide" }).click();
    await expect
      .poll(() => router.state.location.search)
      .toEqual({ months: ["2026-12"], restaurant: "aristide" });
    await filter.getByRole("link", { name: "Tous" }).click();
    await expect.element(row).toBeVisible();

    await fold.click();
    await expect.element(row).not.toBeInTheDocument();
  });

  it("lists every open date in a ribbon above the list, folded months included, each a mark per restaurant", async () => {
    const closed = { ...menuService(3, TODAY), closesAt: TEST_NOW };
    const booked = aristideService();
    const services = [closed, menuService(), booked, menuService(3, "2026-12-01")];
    const { screen } = await renderRoute("/", sessionCache("user", services, [myBooking(booked)]));
    const ribbon = screen.getByRole("navigation", { name: "Aller à une date" });
    expect(
      ribbon
        .getByRole("link")
        .elements()
        .map((link) => link.getAttribute("aria-label")),
    ).toStrictEqual([
      "lundi 5 octobre : Restaurant Pédagogique (clos)",
      "mardi 6 octobre : Restaurant Pédagogique (réserver)",
      "mercredi 7 octobre : Aristide (réservé)",
      "mardi 1er décembre : Restaurant Pédagogique (réserver)",
    ]);
    // Today by name, the months above their first date, the year only beyond this one.
    await expect.element(ribbon.getByText("Auj.")).toBeVisible();
    await expect.element(ribbon.getByText("octobre", { exact: true })).toBeInTheDocument();
    await expect.element(ribbon.getByText("décembre", { exact: true })).toBeInTheDocument();
    const marks = (date: string) =>
      [
        ...ribbon
          .getByRole("link", { name: new RegExp(`^${date}`, "u") })
          .element()
          .querySelectorAll("[data-accent]"),
      ].map((mark) => [
        mark.getAttribute("data-accent"),
        mark.hasAttribute("data-quiet"),
        mark.hasAttribute("data-own"),
      ]);
    expect(marks("lundi 5 octobre")).toStrictEqual([["r1", true, false]]);
    expect(marks("mardi 6 octobre")).toStrictEqual([["r1", false, false]]);
    expect(marks("mercredi 7 octobre")).toStrictEqual([["r2", false, true]]);
  });

  it("jumps from the ribbon to a date of a folded month, unfolding it on the way", async () => {
    // Three to book in October: December folds.
    const services = [
      menuService(),
      aristideService(),
      menuService(3, "2026-10-13"),
      menuService(3, "2026-10-20"),
      menuService(3, "2026-12-01"),
    ];
    const { screen, router } = await renderRoute(
      "/?restaurant=pedagogique",
      sessionCache(null, services),
    );
    const ribbon = screen.getByRole("navigation", { name: "Aller à une date" });
    // Filtered: the dates of that restaurant only.
    await expect.element(ribbon.getByRole("link")).toHaveLength(4);
    const december = ribbon.getByRole("link", { name: /^mardi 1er décembre/u });
    await expect.element(december).not.toHaveAttribute("aria-current");

    await december.click();
    await expect
      .poll(() => router.state.location.search)
      .toEqual({ restaurant: "pedagogique", months: ["2026-12"] });
    expect(router.state.location.hash).toBe("date-2026-12-01");
    await expect
      .element(screen.getByRole("heading", { level: 4, name: "mardi 1er décembre" }))
      .toBeInViewport();
    await expect.element(december).toHaveAttribute("aria-current");
    // The other dates are not current, though they share the address but for its hash.
    await expect
      .element(ribbon.getByRole("link", { name: /^mardi 6 octobre/u }))
      .not.toHaveAttribute("aria-current");
  });

  it("shows everything when nothing can be booked", async () => {
    const full = [menuService(30), menuService(30, "2026-12-01")];
    const { screen } = await renderRoute("/", sessionCache(null, full));
    await expect
      .element(
        screen.getByRole("link", {
          name: /^mardi 1er décembre, Restaurant Pédagogique, sur place : complet$/u,
        }),
      )
      .toBeVisible();
    await expect.element(screen.getByRole("link", { name: /Afficher$/u })).not.toBeInTheDocument();
  });

  it("comes back from a service page to the agenda as one left it, on the row of that service", async () => {
    const later = menuService(3, "2026-12-01");
    const services = [menuService(), aristideService(), itemsService(), later];
    const months = encodeURIComponent(JSON.stringify(["2026-12"]));
    const { screen, router } = await renderRoute(
      `/?restaurant=pedagogique&months=${months}`,
      sessionCache(null, services),
    );
    await screen
      .getByRole("link", { name: /^mardi 1er décembre, Restaurant Pédagogique/u })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-12-01");

    await screen.getByRole("link", { name: "Prochains services" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/");
    expect(router.state.location.search).toEqual({
      restaurant: "pedagogique",
      months: ["2026-12"],
    });
    expect(router.state.location.hash).toBe("service-2026-12-01-pedagogique");
    await expect
      .element(screen.getByRole("link", { name: /^mardi 1er décembre, Restaurant Pédagogique/u }))
      .toBeVisible();
  });

  it("leads from a service page reached from elsewhere to the plain agenda", async () => {
    const { screen } = await renderRoute(
      "/pedagogique/2026-10-06",
      sessionCache(null, [menuService()]),
    );
    const back = screen.getByRole("link", { name: "Prochains services" });
    await expect.element(back).toHaveAttribute("href", "/");
  });

  it("leads from a row to the page of its service", async () => {
    const cache = sessionCache(null, [menuService()]);
    const { screen, router } = await renderRoute("/", cache);
    await screen.getByRole("link", { name: /^mardi 6 octobre, Restaurant Pédagogique/u }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06");
  });

  // The page of a service starts loading before the click: its query is in the cache, the page has not changed.
  it.each([
    ["hovered", (link: Locator) => link.hover()],
    ["focused", (link: Locator) => link.element().focus()],
  ])("preloads the page of a service whose row is %s", async (_, intent) => {
    const service = menuService();
    const cache = sessionCache(null, [service]);
    const { queryKey } = serviceQuery("pedagogique", "2026-10-06");
    cache.removeQueries({ queryKey, exact: true });
    cache.setQueryDefaults(queryKey, { queryFn: () => service });
    const { screen, router } = await renderRoute("/", cache);
    expect(cache.getQueryData(queryKey)).toBeUndefined();

    await intent(screen.getByRole("link", { name: /^mardi 6 octobre, Restaurant Pédagogique/u }));
    await expect.poll(() => cache.getQueryData(queryKey)).toStrictEqual(service);
    expect(router.state.location.pathname).toBe("/");
  });

  it("draws a full service as one quiet line, without the action", async () => {
    const { screen } = await renderRoute("/", sessionCache(null, [menuService(30)]));
    const row = screen.getByRole("link", {
      name: "mardi 6 octobre, Restaurant Pédagogique, sur place : complet",
    });
    await expect.element(row).toHaveTextContent("Restaurant PédagogiqueComplet");
    await expect.element(row.getByText("Réserver")).not.toBeInTheDocument();
  });

  // Every state and who it stops: the tables of `service-state.test.ts`.
  describe("after the closing time of a service", () => {
    const closed = { ...menuService(3, TODAY), closesAt: TEST_NOW };

    it("draws it as one quiet line for a visitor", async () => {
      const { screen } = await renderRoute("/", sessionCache(null, [closed]));
      const row = screen.getByRole("link", {
        name: "lundi 5 octobre, Restaurant Pédagogique, sur place : réservations closes",
      });
      await expect.element(row).toHaveTextContent("Restaurant PédagogiqueRéservations closes");
      await expect
        .element(screen.getByRole("heading", { level: 4, name: "Aujourd'hui lun. 5 oct." }))
        .toBeVisible();
    });

    it("still offers staff to book", async () => {
      const { screen } = await renderRoute("/", sessionCache("staff", [closed]));
      await expect
        .element(
          screen.getByRole("link", {
            name: "lundi 5 octobre, Restaurant Pédagogique, sur place : réserver",
          }),
        )
        .toBeVisible();
    });
  });

  it("says so when no service is open", async () => {
    const { screen } = await renderRoute("/", sessionCache(null));
    await expect
      .element(screen.getByText("Aucun service n'est ouvert pour le moment."))
      .toBeVisible();
  });
});

describe("public pages", () => {
  it.each([
    ["/", "Réservations"],
    ["/aristide", "Page introuvable"],
    ["/pedagogique/2026-10-05", "lundi 5 octobre 2026"],
    ["/nowhere", "Page introuvable"],
    ["/nowhere/2026-10-05", "Restaurant introuvable"],
    ["/aristide/2026-02-31", "Page introuvable"],
  ])("%s shows « %s » to a visitor", async (url, title) => {
    const cache = sessionCache(null);
    fillService(cache, "pedagogique", "2026-10-05", null);
    fillService(cache, "nowhere", "2026-10-05", null);
    const { screen } = await renderRoute(url, cache);
    await expect.element(screen.getByRole("heading", { level: 1, name: title })).toBeVisible();
  });

  it("leads from the not-found page back to the home page", async () => {
    const { screen, router } = await renderRoute("/nowhere", sessionCache(null));
    await screen.getByRole("link", { name: "Revenir à l'accueil" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Réservations" }))
      .toBeVisible();
  });
});

describe("service page", () => {
  const menu = { ...menuService(22), note: "Service à 12 h 15." };

  it("states what one needs to decide, under the restaurant and the day", async () => {
    const { screen, router } = await renderRoute(
      "/pedagogique/2026-10-06",
      sessionCache(null, [menu]),
    );
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" }))
      .toBeVisible();
    await expect.element(main.getByText("Restaurant Pédagogique")).toBeVisible();
    await expect.element(main.getByText("Thème : Automne")).toBeVisible();
    await expect
      .element(main.getByText("Velouté de potimarron, suprême de volaille, tarte fine"))
      .toBeVisible();
    await expect.element(main.getByText("Service à 12 h 15.")).toBeVisible();
    const prices = main.getByRole("list", { name: "Prix d'une place" }).getByRole("listitem");
    await expect.element(prices).toHaveLength(3);
    await expect.poll(() => prices.nth(0).element().textContent).toMatch(/^Élève4,95\s€$/u);
    await expect.poll(() => prices.nth(1).element().textContent).toMatch(/^Personnel6,10\s€$/u);
    await expect.poll(() => prices.nth(2).element().textContent).toMatch(/^Extérieur9,90\s€$/u);
    await expect.element(main.getByText("Votre tarif")).not.toBeInTheDocument();
    await expect.element(main.getByText("8 places restantes")).toBeVisible();
    await expect
      .element(main.getByText(/^Réservation jusqu'au mardi 6 octobre à 10\sh\s00$/u))
      .toBeVisible();

    await main.getByRole("link", { name: "Prochains services" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/");
  });

  it("puts the price of the account's tier first", async () => {
    const cache = patchMe(sessionCache("user", [menu]), { tier: "staff" });
    const { screen } = await renderRoute("/pedagogique/2026-10-06", cache);
    const prices = screen.getByRole("list", { name: "Prix d'une place" }).getByRole("listitem");
    await expect
      .poll(() => prices.nth(0).element().textContent)
      .toMatch(/^Personnel6,10\s€Votre tarif$/u);
    await expect.poll(() => prices.nth(1).element().textContent).toMatch(/^Élève4,95\s€$/u);
  });

  it("stresses the seats left when few are left", async () => {
    const service = menuService(27);
    const { screen } = await renderRoute("/pedagogique/2026-10-06", sessionCache(null, [service]));
    await expect
      .element(screen.getByText("3 places restantes"))
      .toHaveAttribute("data-state", "almostFull");
  });

  it("says that the restaurant does not open on a day without service, and leads home", async () => {
    const cache = sessionCache(null);
    fillService(cache, "aristide", "2026-10-07", null);
    const { screen, router } = await renderRoute("/aristide/2026-10-07", cache);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "mercredi 7 octobre 2026" }))
      .toBeVisible();
    await expect.element(screen.getByText("Aristide")).toBeVisible();
    await expect.element(screen.getByText("Le restaurant n'ouvre pas ce jour-là.")).toBeVisible();
    await screen.getByRole("link", { name: "Voir les prochains services" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/");
  });

  it("says that an unknown restaurant does not exist, and leads home", async () => {
    const cache = sessionCache(null);
    fillService(cache, "nowhere", "2026-10-07", null);
    const { screen } = await renderRoute("/nowhere/2026-10-07", cache);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Restaurant introuvable" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Voir les prochains services" }))
      .toBeVisible();
  });

  it.each([
    ["cancelled", cancelled(menuService(22)), "Ce service est annulé."],
    ["past", menuService(22, "2026-10-02"), "Ce service est passé."],
  ])("says that a %s service is so, and offers nothing", async (_, service, text) => {
    const { screen } = await renderRoute(
      `/pedagogique/${service.date}`,
      sessionCache("user", [service], [myBooking(service)]),
    );
    await expect.element(screen.getByText(text)).toBeVisible();
    await expect.element(screen.getByText(/^Réservation jusqu'au/u)).not.toBeInTheDocument();
    // The one button left folds the ticket of the booking.
    await expect
      .element(screen.getByRole("main").getByRole("button", { name: /Réserver|Modifier|Annuler/u }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("main").getByRole("link", { name: /Réserver|Modifier/u }))
      .not.toBeInTheDocument();
  });

  // Every state and who it stops: the tables of `service-state.test.ts`.
  it("says why a service past its closing time cannot be booked, without the cutoff", async () => {
    const service = { ...menuService(3, TODAY), closesAt: TEST_NOW };
    const { screen } = await renderRoute(`/pedagogique/${TODAY}`, sessionCache(null, [service]));
    await expect.element(screen.getByText("Thème : Automne")).toBeVisible();
    await expect
      .element(screen.getByText(/^Les réservations en ligne sont closes depuis le /u))
      .toBeVisible();
    await expect.element(screen.getByText(/^\d+ places? restantes?$/u)).not.toBeInTheDocument();
    await expect.element(screen.getByText(/^Réservation jusqu'au/u)).not.toBeInTheDocument();
    await expect.element(screen.getByRole("link", { name: /Réserver/u })).not.toBeInTheDocument();
    await expect.element(screen.getByRole("button", { name: /Réserver/u })).not.toBeInTheDocument();
  });
});

describe("pages reserved to an account or a role", () => {
  it.each([
    ["/me", "user", "Mon compte"],
    ["/staff", "user", "Accès réservé"],
    ["/staff", "staff", "Planning"],
    ["/staff/open", "staff", "Nouveau jour"],
    ["/staff/aristide/open", "staff", "Page introuvable"],
    ["/staff/pedagogique", "staff", "Page introuvable"],
    ["/staff/aristide/2026-02-31", "staff", "Page introuvable"],
    ["/staff/nowhere/open", "staff", "Page introuvable"],
    ["/staff/users", "staff", "Accès réservé"],
    ["/staff/restaurants", "admin", "Restaurants"],
  ] as const)("%s as %s shows « %s »", async (url, who, title) => {
    const { screen } = await renderRoute(url, sessionCache(who));
    await expect.element(screen.getByRole("heading", { level: 1, name: title })).toBeVisible();
  });

  it.each(["/me", "/staff", "/staff/open", "/staff/pedagogique/2026-10-06", "/staff/users"])(
    "sends a visitor on %s to sign in, to come back to it",
    async (url) => {
      const { router } = await renderRoute(url, sessionCache(null));
      await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
      expect(router.state.location.search).toEqual({ redirect: url });
      // The guarded page is replaced: « back » does not lead to it again.
      expect(router.history.length).toBe(1);
    },
  );
});

describe("header", () => {
  it("names the site on every page, and leads back to the home page", async () => {
    const { screen, router } = await renderRoute("/sign-in", sessionCache(null));
    const header = screen.getByRole("banner");
    await expect.element(header.getByText("Restaurants pédagogiques")).toBeVisible();
    await header.getByRole("link", { name: "Restaurants pédagogiques, accueil" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/");
  });

  it.each([
    ["staff", 3],
    [null, 2],
  ] as const)(
    "keeps the name of the site and the links of %s on one row of a 390 px phone",
    async (who, count) => {
      await page.viewport(390, 844);
      const { screen } = await renderRoute("/", sessionCache(who));
      const header = screen.getByRole("banner");
      await expect.element(header.getByRole("link")).toHaveLength(count);
      const links = header.getByRole("link").elements();
      const tops = links.map((link) => link.getBoundingClientRect().top);
      const bottoms = links.map((link) => link.getBoundingClientRect().bottom);
      // Every link overlaps every other one vertically, and none leaves the window.
      expect(Math.max(...tops)).toBeLessThan(Math.min(...bottoms));
      for (const link of links) {
        expect(link.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
      }
      expect(header.element().getBoundingClientRect().height).toBeLessThan(72);
    },
  );

  it("offers a visitor to sign in, and nothing reserved to an account", async () => {
    const { screen } = await renderRoute("/", sessionCache(null));
    const nav = screen.getByRole("navigation", { name: "Navigation principale" });
    await expect.element(nav.getByRole("link", { name: "Se connecter" })).toBeVisible();
    await expect.element(nav.getByRole("link", { name: "Mon compte" })).not.toBeInTheDocument();
    await expect.element(nav.getByRole("link", { name: "Équipe" })).not.toBeInTheDocument();
  });

  it("links a user to their account, not to the staff area", async () => {
    const { screen } = await renderRoute("/", sessionCache("user"));
    const nav = screen.getByRole("navigation", { name: "Navigation principale" });
    await expect.element(nav.getByRole("link", { name: "Mon compte" })).toBeVisible();
    await expect.element(nav.getByRole("link", { name: "Se connecter" })).not.toBeInTheDocument();
    await expect.element(nav.getByRole("link", { name: "Équipe" })).not.toBeInTheDocument();
  });

  it("links staff to the staff area", async () => {
    const { screen } = await renderRoute("/", sessionCache("staff"));
    const nav = screen.getByRole("navigation", { name: "Navigation principale" });
    await expect.element(nav.getByRole("link", { name: "Équipe" })).toBeVisible();
    await expect.element(nav.getByRole("link", { name: "Mon compte" })).toBeVisible();
  });
});

describe("account page", () => {
  it("shows the profile of the account and the address it signed in with", async () => {
    const { screen } = await renderRoute("/me", sessionCache("user"));
    await expect
      .element(screen.getByRole("textbox", { name: "Nom et prénom" }))
      .toHaveValue("Camille Martin");
    await expect
      .element(screen.getByRole("textbox", { name: "Classe ou service" }))
      .toHaveValue("2 MHR");
    await expect.element(screen.getByRole("radio", { name: "Élève" })).toBeChecked();
    await expect.element(screen.getByRole("radio", { name: "Personnel" })).not.toBeChecked();
    await expect.element(screen.getByText("Connecté avec user@example.test.")).toBeVisible();
    await expect.element(screen.getByRole("button", { name: "Se déconnecter" })).toBeVisible();
  });

  it("refuses an empty name before sending anything", async () => {
    const { screen } = await renderRoute("/me", sessionCache("user"));
    await screen.getByRole("textbox", { name: "Nom et prénom" }).clear();
    await screen.getByRole("button", { name: "Enregistrer" }).click();
    await expect.element(screen.getByText("Indiquez vos nom et prénom.")).toBeVisible();
  });

  it("asks an account without a tier to pick one before saving, and sends it", async () => {
    const cache = patchMe(sessionCache("user"), { tier: null });
    const save = vi.spyOn(ConvexReactClient.prototype, "mutation").mockResolvedValue(null);
    const { screen } = await renderRoute("/me", cache);
    const tier = screen.getByRole("radiogroup", { name: "Vous êtes" });
    await expect.element(tier.getByRole("radio", { name: "Élève" })).not.toBeChecked();
    await expect.element(tier.getByRole("radio", { name: "Personnel" })).not.toBeChecked();
    await screen.getByRole("button", { name: "Enregistrer" }).click();
    await expect
      .element(screen.getByText("Indiquez si vous êtes élève ou personnel."))
      .toBeVisible();
    expect(save).not.toHaveBeenCalled();

    await tier.getByRole("radio", { name: "Personnel" }).click();
    await screen.getByRole("button", { name: "Enregistrer" }).click();
    await expect.poll(() => save.mock.calls).toHaveLength(1);
    expect(save.mock.calls[0]?.[1]).toEqual({
      name: "Camille Martin",
      className: "2 MHR",
      tier: "staff",
    });
  });

  it("signs out to the home page", async () => {
    const { screen, router } = await renderRoute("/me", sessionCache("user"));
    await screen.getByRole("button", { name: "Se déconnecter" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/");
  });

  it("leaves the account page for the home page when the account goes on the way", async () => {
    const cache = sessionCache("user");
    const { screen, router } = await renderRoute("/me", cache);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Mon compte" }))
      .toBeVisible();
    // What a sign-out does: the router leaves the page while the live query answers that nobody is signed in.
    void router.navigate({ to: "/" });
    cache.setQueryData(meQuery.queryKey, null);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Réservations" }))
      .toBeVisible();
    expect(router.state.location.href).toBe("/");
  });

  it("sends the visitor to sign in when the session ends elsewhere", async () => {
    const cache = sessionCache("user");
    const { screen, router } = await renderRoute("/me", cache);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Mon compte" }))
      .toBeVisible();
    cache.setQueryData(meQuery.queryKey, null);
    await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
    expect(router.state.location.search).toEqual({ redirect: "/me" });
  });
});

describe("a takeaway day", () => {
  const takeaway = itemsService("2026-10-07");

  it("lists its items in its row, each with its price and its stock when low or out, and leads to its page", async () => {
    const { screen, router } = await renderRoute("/", sessionCache(null, [takeaway]));
    const row = screen.getByRole("link", {
      name: "mercredi 7 octobre, Aristide, à emporter : commander",
    });
    await expect.element(row.getByText("À emporter")).toBeVisible();
    await expect.element(row.getByText(/^Lasagnes3 restants4,50\s€$/u)).toBeVisible();
    await expect.element(row.getByText(/^Bowl végétarienépuisé5,50\s€$/u)).toBeVisible();
    await expect.element(row.getByText(/^Cookie1,50\s€$/u)).toBeVisible();
    await expect.element(row.getByText(/places restantes|dès/u)).not.toBeInTheDocument();
    await expect.element(row.getByText("Commander")).toBeVisible();
    await row.click();
    await expect.poll(() => router.state.location.pathname).toBe("/aristide/2026-10-07");
  });

  it("shows its items with their options and the cutoff on its page", async () => {
    const { screen } = await renderRoute("/aristide/2026-10-07", sessionCache(null, [takeaway]));
    const main = screen.getByRole("main");
    await expect.element(main.getByText("Retrait au comptoir à partir de 11 h 45")).toBeVisible();
    await expect.element(main.getByText("Garniture : Frites ou Salade")).toBeVisible();
    await expect.element(main.getByText("Bowl végétarien")).toBeVisible();
    await expect.element(main.getByText("Épuisé")).toBeVisible();
    await expect.element(main.getByText(/^Commande jusqu'au mercredi 7 octobre/u)).toBeVisible();
    await expect
      .element(main.getByRole("list", { name: "Prix d'une place" }))
      .not.toBeInTheDocument();
  });

  it("says when no item is announced yet", async () => {
    const { screen } = await renderRoute(
      "/aristide/2026-10-07",
      sessionCache(null, [itemsService("2026-10-07", [])]),
    );
    await expect
      .element(screen.getByText("Les plats de ce jour ne sont pas encore annoncés."))
      .toBeVisible();
  });
});
