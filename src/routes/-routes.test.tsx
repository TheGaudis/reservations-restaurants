import { describe, expect, it } from "vitest";

import { renderRoute } from "@/test/render";
import { sessionCache } from "@/test/session";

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
  it.each([null, "user", "staff", "admin"] as const)(
    "links to the account page when signed in as %s",
    async (who) => {
      const { screen } = await renderRoute("/", sessionCache(who));
      const nav = screen.getByRole("navigation", { name: "Navigation principale" });
      await expect.element(nav.getByRole("link", { name: "Mon compte" })).toBeVisible();
    },
  );

  it.each(["staff", "admin"] as const)("links to the staff area for %s", async (who) => {
    const { screen } = await renderRoute("/", sessionCache(who));
    const nav = screen.getByRole("navigation", { name: "Navigation principale" });
    await expect.element(nav.getByRole("link", { name: "Équipe" })).toBeVisible();
  });

  it.each([null, "user"] as const)("hides the staff area from %s", async (who) => {
    const { screen } = await renderRoute("/", sessionCache(who));
    const nav = screen.getByRole("navigation", { name: "Navigation principale" });
    await expect.element(nav.getByRole("link", { name: "Mon compte" })).toBeVisible();
    await expect.element(nav.getByRole("link", { name: "Équipe" })).not.toBeInTheDocument();
  });
});
