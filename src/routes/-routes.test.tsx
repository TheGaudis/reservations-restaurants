import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TEST_NOW } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { itemsService, menuService } from "@/test/services";
import { sessionCache } from "@/test/session";

// The home loader reads « today » from the clock.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("home page", () => {
  it("lists the open services with what is served and what is left", async () => {
    const cancelled = { ...menuService(), id: itemsService().id, status: "cancelled" as const };
    const cache = sessionCache(null, [menuService(), itemsService(), cancelled]);
    const { screen } = await renderRoute("/", cache);
    const cards = screen.getByRole("article");
    await expect.element(cards).toHaveLength(2);

    const menu = cards.nth(0);
    await expect.element(menu.getByRole("heading", { name: "mardi 6 octobre 2026" })).toBeVisible();
    await expect.element(menu.getByText("Restaurant Pédagogique")).toBeVisible();
    await expect.element(menu.getByText("Automne")).toBeVisible();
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
    await expect.element(items.getByText("4,50 €")).toBeVisible();
    await expect.element(items.getByText("6 / 20")).toBeVisible();
    await expect.element(items.getByText("Épuisé")).toBeVisible();
    await expect.element(items.getByText("Retrait entre 12 h et 13 h.")).toBeVisible();
  });

  it("leads from a service to its page", async () => {
    const { screen, router } = await renderRoute("/", sessionCache(null, [menuService()]));
    await screen.getByRole("link", { name: "mardi 6 octobre 2026" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06");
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
    ["/pedagogique/2026-10-06", "mardi 6 octobre 2026"],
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
