import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";

import type { Service } from "@/features/services/services-query";
import { TEST_NOW, TODAY } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { itemsService, menuService } from "@/test/services";
import { fillCalendar, sessionCache } from "@/test/session";

// The loaders read « today » and « now » from the clock.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

const cancelled = (service: Service): Service => ({ ...service, status: "cancelled" });

describe("home page", () => {
  it("lists the open services with what is served and what is left", async () => {
    const hidden = { ...cancelled(menuService()), id: itemsService().id };
    const cache = sessionCache(null, [menuService(), itemsService(), hidden]);
    const { screen } = await renderRoute("/", cache);
    const cards = screen.getByRole("article");
    await expect.element(cards).toHaveLength(2);

    const menu = cards.nth(0);
    await expect.element(menu.getByRole("heading", { name: "mardi 6 octobre 2026" })).toBeVisible();
    await expect.element(menu.getByText("Restaurant Pédagogique")).toBeVisible();
    await expect.element(menu.getByText("Thème du jour")).toBeVisible();
    await expect.element(menu.getByText("Automne")).toBeVisible();
    await expect.element(menu.getByText("Menu du jour")).toBeVisible();
    await expect
      .element(menu.getByText("Velouté de potimarron, suprême de volaille, tarte fine"))
      .toBeVisible();
    await expect.element(menu.getByText("8 / 30 couverts")).toBeVisible();
    await expect.element(menu.getByText("Bientôt complet")).toBeVisible();

    const items = cards.nth(1);
    await expect
      .element(items.getByRole("heading", { name: "mercredi 7 octobre 2026" }))
      .toBeVisible();
    await expect.element(items.getByText("Aristide")).toBeVisible();
    await expect.element(items.getByRole("listitem")).toHaveLength(3);
    await expect.element(items.getByText("Lasagnes — 4,50 €")).toBeVisible();
    await expect.element(items.getByText("6 / 20")).toBeVisible();
    await expect.element(items.getByText("Épuisé")).toBeVisible();
    await expect.element(items.getByText("Retrait entre 12 h et 13 h.")).toBeVisible();
  });

  it("leads from a service to its page", async () => {
    const cache = sessionCache(null, [menuService()]);
    fillCalendar(cache, "pedagogique", [menuService()], { selected: "2026-10-06" });
    const { screen, router } = await renderRoute("/", cache);
    await screen.getByRole("link", { name: "mardi 6 octobre 2026" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06");
  });

  it("presents each restaurant, with a link to its calendar", async () => {
    const { screen, router } = await renderRoute("/", sessionCache(null));
    await expect
      .element(screen.getByRole("heading", { level: 2, name: "Restaurant Pédagogique" }))
      .toBeVisible();
    await expect
      .element(screen.getByText("Un menu servi à table, réservé par nombre de couverts."))
      .toBeVisible();
    await screen.getByRole("link", { name: "Aristide", exact: true }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/aristide");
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
    ["/aristide", "Aristide"],
    ["/pedagogique/2026-10-05", "Restaurant Pédagogique"],
    ["/unknown/path/of/the/site", "Page introuvable"],
    ["/nowhere", "Page introuvable"],
    ["/aristide/2026-02-31", "Page introuvable"],
    ["/aristide/tomorrow", "Page introuvable"],
    ["/staff/nowhere/open", "Page introuvable"],
  ])("%s shows « %s » to a visitor", async (url, title) => {
    const { screen } = await renderRoute(url, sessionCache(null));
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

// Monday 5 October 2026 is « today »: the week shown first runs from the 5th to the 11th.
describe("calendar of a restaurant", () => {
  const week = [
    menuService(3, "2026-10-05"),
    menuService(22, "2026-10-06"),
    menuService(30, "2026-10-08"),
    cancelled(menuService(3, "2026-10-09")),
  ];

  function day(screen: Awaited<ReturnType<typeof renderRoute>>["screen"], name: string) {
    return screen.getByRole("grid").getByRole("button", { name, exact: true });
  }

  it("shows the restaurant, the week of today and the state of each day", async () => {
    const { screen } = await renderRoute("/pedagogique", sessionCache(null, week));
    await expect
      .element(screen.getByText("Un menu servi à table, réservé par nombre de couverts."))
      .toBeVisible();
    await expect.element(screen.getByRole("grid")).toHaveAccessibleName("5 – 11 oct. 2026");
    await expect.element(screen.getByRole("gridcell")).toHaveLength(7);
    for (const name of [
      "lundi 5 octobre 2026, places disponibles",
      "mardi 6 octobre 2026, bientôt complet",
      "mercredi 7 octobre 2026, aucun service",
      "jeudi 8 octobre 2026, complet",
      "vendredi 9 octobre 2026, aucun service",
    ]) {
      await expect.element(day(screen, name)).toBeVisible();
    }
    const today = day(screen, "lundi 5 octobre 2026, places disponibles");
    await expect.element(today).toHaveAttribute("aria-current", "date");
    await expect
      .element(screen.getByRole("gridcell", { selected: true }).getByRole("button"))
      .toHaveAttribute("data-iso", TODAY);
    // The card of today, under the calendar.
    await expect
      .element(screen.getByRole("article").getByRole("heading", { name: "lundi 5 octobre 2026" }))
      .toBeVisible();
  });

  it("marks a day of a week before as past, and a day after its closing time as closed", async () => {
    const services = [
      menuService(3, "2026-10-02"),
      { ...menuService(3, "2026-10-05"), closesAt: TEST_NOW },
    ];
    const cache = sessionCache(null, services);
    fillCalendar(cache, "pedagogique", services, { selected: TODAY, period: "2026-09-30" });
    const { screen } = await renderRoute("/pedagogique", cache);
    await expect
      .element(day(screen, "lundi 5 octobre 2026, places disponibles, réservations closes"))
      .toBeVisible();
    await screen.getByRole("button", { name: "Semaine précédente" }).click();
    await expect
      .element(day(screen, "vendredi 2 octobre 2026, places disponibles, passé"))
      .toBeVisible();
    await expect.element(day(screen, "jeudi 1er octobre 2026, aucun service, passé")).toBeVisible();
  });

  it("opens the page of the day that is clicked", async () => {
    const cache = sessionCache(null, week);
    fillCalendar(cache, "pedagogique", week, { selected: "2026-10-06" });
    const { screen, router } = await renderRoute("/pedagogique", cache);
    await day(screen, "mardi 6 octobre 2026, bientôt complet").click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06");
    const selected = screen.getByRole("gridcell", { selected: true }).getByRole("button");
    await expect.element(selected).toHaveAttribute("data-iso", "2026-10-06");
    const card = screen.getByRole("article");
    await expect.element(card.getByRole("heading", { name: "mardi 6 octobre 2026" })).toBeVisible();
    await expect.element(card.getByText("8 / 30 couverts")).toBeVisible();
  });

  it("follows the arrow keys from a day to the next, and keeps the focus on the day", async () => {
    const cache = sessionCache(null, week);
    fillCalendar(cache, "pedagogique", week, { selected: "2026-10-06" });
    fillCalendar(cache, "pedagogique", week, { selected: "2026-10-07" });
    const { screen, router } = await renderRoute("/pedagogique", cache);
    const selected = screen.getByRole("gridcell", { selected: true }).getByRole("button");
    await expect.element(selected).toHaveAttribute("data-iso", TODAY);
    selected.element().focus();

    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06");
    await expect.element(selected).toHaveAttribute("data-iso", "2026-10-06");
    await expect.element(selected).toHaveFocus();

    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-07");
    await expect.element(selected).toHaveAttribute("data-iso", "2026-10-07");
    await expect.element(selected).toHaveFocus();
  });

  it("keeps the view in the URL, the week being the default", async () => {
    const cache = sessionCache(null, week);
    fillCalendar(cache, "pedagogique", week, { selected: TODAY, view: "month" });
    const { screen, router } = await renderRoute("/pedagogique", cache);
    const views = screen.getByRole("group", { name: "Affichage du calendrier" });
    await expect
      .element(views.getByRole("button", { name: "Semaine" }))
      .toHaveAttribute("aria-pressed", "true");

    await views.getByRole("button", { name: "Mois" }).click();
    await expect.poll(() => router.state.location.searchStr).toBe("?view=month");
    await expect.element(screen.getByRole("grid")).toHaveAccessibleName("Octobre 2026");
    await expect.element(screen.getByRole("gridcell")).toHaveLength(42);
    await expect.element(day(screen, "jeudi 8 octobre 2026, complet")).toBeVisible();

    await views.getByRole("button", { name: "Semaine" }).click();
    await expect.poll(() => router.state.location.searchStr).toBe("");
    await expect.element(screen.getByRole("gridcell")).toHaveLength(7);
  });

  it("reads a month view from the URL, and falls back to the week for an unknown view", async () => {
    const cache = sessionCache(null, week);
    fillCalendar(cache, "pedagogique", week, { selected: TODAY, view: "month" });
    const month = await renderRoute("/pedagogique?view=month", cache);
    await expect.element(month.screen.getByRole("gridcell")).toHaveLength(42);
    await month.screen.unmount();

    const fallback = await renderRoute("/pedagogique?view=year&period=soon", cache);
    await expect.element(fallback.screen.getByRole("gridcell")).toHaveLength(7);
    await expect
      .element(fallback.screen.getByRole("grid"))
      .toHaveAccessibleName("5 – 11 oct. 2026");
  });

  it("moves to another week without changing the selected day, and comes back to today", async () => {
    const cache = sessionCache(null, week);
    fillCalendar(cache, "pedagogique", week, { selected: "2026-10-06" });
    fillCalendar(cache, "pedagogique", week, { selected: "2026-10-06", period: "2026-10-13" });
    const { screen, router } = await renderRoute("/pedagogique/2026-10-06", cache);
    await screen.getByRole("button", { name: "Semaine suivante" }).click();
    await expect.poll(() => router.state.location.searchStr).toBe("?period=2026-10-13");
    expect(router.state.location.pathname).toBe("/pedagogique/2026-10-06");
    await expect.element(screen.getByRole("grid")).toHaveAccessibleName("12 – 18 oct. 2026");
    await expect
      .element(screen.getByRole("article").getByRole("heading", { name: "mardi 6 octobre 2026" }))
      .toBeVisible();

    await screen.getByRole("link", { name: "Aujourd'hui" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique");
    await expect.element(screen.getByRole("grid")).toHaveAccessibleName("5 – 11 oct. 2026");
  });
});

describe("service page", () => {
  it("shows the items of a takeaway service, with price and portions left", async () => {
    const cache = sessionCache(null);
    fillCalendar(cache, "aristide", [itemsService()], { selected: "2026-10-07" });
    const { screen } = await renderRoute("/aristide/2026-10-07", cache);
    await expect.element(screen.getByRole("heading", { level: 1, name: "Aristide" })).toBeVisible();
    await expect
      .element(screen.getByRole("gridcell", { selected: true }).getByRole("button"))
      .toHaveAccessibleName("mercredi 7 octobre 2026, bientôt complet");
    const card = screen.getByRole("article");
    await expect
      .element(card.getByRole("heading", { level: 2, name: "mercredi 7 octobre 2026" }))
      .toBeVisible();
    await expect.element(card.getByText("Note", { exact: true })).toBeVisible();
    await expect.element(card.getByText("Retrait entre 12 h et 13 h.")).toBeVisible();
    await expect.element(card.getByRole("listitem")).toHaveLength(3);
    await expect.element(card.getByText("Bowl — 6,00 €")).toBeVisible();
    await expect.element(card.getByText("15 / 15")).toBeVisible();
    await expect.element(card.getByText("Épuisé")).toBeVisible();
  });

  it("says that nothing can be booked on a day without service", async () => {
    const cache = sessionCache(null);
    fillCalendar(cache, "aristide", [], { selected: "2026-10-07" });
    const { screen } = await renderRoute("/aristide/2026-10-07", cache);
    await expect
      .element(screen.getByRole("heading", { level: 2, name: "mercredi 7 octobre 2026" }))
      .toBeVisible();
    await expect.element(screen.getByText("Aucune réservation possible ce jour-là.")).toBeVisible();
    await expect.element(screen.getByRole("link", { name: "Réserver" })).not.toBeInTheDocument();
  });

  it("leads from an open service to its booking page", async () => {
    const cache = sessionCache("user");
    fillCalendar(cache, "pedagogique", [menuService()], { selected: "2026-10-06" });
    const { screen, router } = await renderRoute("/pedagogique/2026-10-06", cache);
    await screen.getByRole("link", { name: "Réserver" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06/book");
  });

  it.each([
    ["full", menuService(30), "Complet."],
    ["cancelled", cancelled(menuService(3)), "Ce service est annulé."],
    [
      "past its closing time",
      { ...menuService(3, TODAY), closesAt: TEST_NOW },
      "Les réservations en ligne sont closes pour ce jour.",
    ],
  ])("does not offer to book a service that is %s", async (_, service, reason) => {
    const cache = sessionCache(null);
    fillCalendar(cache, "pedagogique", [service], { selected: service.date });
    const { screen } = await renderRoute(`/pedagogique/${service.date}`, cache);
    await expect.element(screen.getByRole("article").getByText("Automne")).toBeVisible();
    await expect.element(screen.getByText(reason)).toBeVisible();
    await expect.element(screen.getByRole("link", { name: "Réserver" })).not.toBeInTheDocument();
  });

  it("does not offer to book a service of a past day", async () => {
    const service = menuService(3, "2026-10-02");
    const cache = sessionCache(null);
    fillCalendar(cache, "pedagogique", [service], { selected: service.date });
    const { screen } = await renderRoute("/pedagogique/2026-10-02", cache);
    await expect.element(screen.getByRole("article").getByText("Automne")).toBeVisible();
    await expect.element(screen.getByRole("link", { name: "Réserver" })).not.toBeInTheDocument();
  });

  it("says that every item is sold out", async () => {
    const service = itemsService();
    if (service.detail.mode !== "items") throw new Error("itemsService is not an items service");
    const soldOut = {
      ...service,
      detail: {
        ...service.detail,
        items: service.detail.items.map((item) => ({ ...item, booked: item.stock })),
      },
    };
    const cache = sessionCache(null);
    fillCalendar(cache, "aristide", [soldOut], { selected: soldOut.date });
    const { screen } = await renderRoute("/aristide/2026-10-07", cache);
    await expect.element(screen.getByText("Tous les plats sont épuisés.")).toBeVisible();
    await expect.element(screen.getByRole("link", { name: "Réserver" })).not.toBeInTheDocument();
  });
});

describe("pages reserved to an account or a role", () => {
  it.each([
    ["/me", null, "Connexion requise"],
    ["/me", "user", "Mon compte"],
    ["/aristide/2026-10-06/book", null, "Connexion requise"],
    ["/aristide/2026-10-06/book", "user", "Réserver"],
    ["/staff", null, "Connexion requise"],
    ["/staff", "user", "Accès réservé"],
    ["/staff", "staff", "Équipe"],
    ["/staff", "admin", "Équipe"],
    ["/staff/aristide/open", "user", "Accès réservé"],
    ["/staff/aristide/open", "staff", "Ouvrir un jour"],
    ["/staff/aristide/2026-10-06", "staff", "mardi 6 octobre 2026"],
    ["/staff/aristide/2026-02-31", "staff", "Page introuvable"],
    ["/staff/nowhere/open", "staff", "Page introuvable"],
    ["/staff/users", "staff", "Accès réservé"],
    ["/staff/users", "admin", "Comptes"],
    ["/staff/restaurants", "staff", "Accès réservé"],
    ["/staff/restaurants", "admin", "Restaurants"],
  ] as const)("%s as %s shows « %s »", async (url, who, title) => {
    const { screen } = await renderRoute(url, sessionCache(who));
    await expect.element(screen.getByRole("heading", { level: 1, name: title })).toBeVisible();
  });
});

describe("header", () => {
  it("shows the logo, the school and the restaurants, and leads back to the home page", async () => {
    const { screen, router } = await renderRoute("/sign-in", sessionCache(null));
    const header = screen.getByRole("banner");
    await expect.element(header.getByRole("img", { name: "Lycée Aristide Briand" })).toBeVisible();
    await expect.element(header.getByText("Lycée professionnel Aristide Briand")).toBeVisible();
    await expect
      .element(
        header.getByText(
          "Aristide et Restaurant Pédagogique · Menu servi sur place ou plats à emporter, selon le jour",
        ),
      )
      .toBeVisible();
    await header.getByRole("link", { name: "Réservations des restaurants pédagogiques" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/");
  });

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

  it.each(["staff", "admin"] as const)("links to the staff area for %s", async (who) => {
    const { screen } = await renderRoute("/", sessionCache(who));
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
    await expect.element(screen.getByText("Connecté avec user@example.test.")).toBeVisible();
    await expect.element(screen.getByRole("button", { name: "Se déconnecter" })).toBeVisible();
  });

  it("refuses an empty name before sending anything", async () => {
    const { screen } = await renderRoute("/me", sessionCache("user"));
    await screen.getByRole("textbox", { name: "Nom et prénom" }).clear();
    await screen.getByRole("button", { name: "Enregistrer" }).click();
    await expect.element(screen.getByText("Indiquez vos nom et prénom.")).toBeVisible();
  });

  it("sends a visitor to the sign-in page", async () => {
    const { screen, router } = await renderRoute("/me", sessionCache(null));
    await screen.getByRole("link", { name: "Se connecter" }).last().click();
    await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
  });
});
