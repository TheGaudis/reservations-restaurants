import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { serviceQuery, type Service } from "@/features/services/services-query";
import { TEST_NOW } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { itemsService, menuService } from "@/test/services";
import { sessionCache } from "@/test/session";

// The loaders read « today » and « now » from the clock.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

const cancelled = (service: Service): Service => ({ ...service, status: "cancelled" });

/** A cache that also holds what the staff page of `date` preloads. */
function cacheWithDay(restaurant: string, date: string, service: Service | null) {
  const cache = sessionCache("staff", service === null ? [] : [service]);
  cache.setQueryData(serviceQuery(restaurant, date).queryKey, service);
  return cache;
}

describe("staff navigation", () => {
  it("leads a staff member back to the dashboard, without the pages of an admin", async () => {
    const { screen, router } = await renderRoute("/staff/pedagogique/open", sessionCache("staff"));
    const nav = screen.getByRole("navigation", { name: "Espace équipe" });
    await expect.element(nav.getByRole("link", { name: "Comptes" })).not.toBeInTheDocument();
    await expect.element(nav.getByRole("link", { name: "Restaurants" })).not.toBeInTheDocument();
    await nav.getByRole("link", { name: "Tableau de bord" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff");
    await expect
      .element(nav.getByRole("link", { name: "Tableau de bord" }))
      .toHaveAttribute("aria-current", "page");
  });

  it("links an admin to the accounts and to the restaurants", async () => {
    const { screen, router } = await renderRoute("/staff", sessionCache("admin"));
    const nav = screen.getByRole("navigation", { name: "Espace équipe" });
    await nav.getByRole("link", { name: "Comptes" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/users");
    await nav.getByRole("link", { name: "Restaurants" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/restaurants");
  });

  it.each([null, "user"] as const)("is not shown to %s", async (who) => {
    const { screen } = await renderRoute("/staff", sessionCache(who));
    await expect.element(screen.getByRole("heading", { level: 1 })).toBeVisible();
    await expect
      .element(screen.getByRole("navigation", { name: "Espace équipe" }))
      .not.toBeInTheDocument();
  });
});

describe("staff dashboard", () => {
  it("lists the coming services of each restaurant with their fill level", async () => {
    const services = [
      menuService(22, "2026-10-06"),
      itemsService(),
      cancelled(menuService(3, "2026-10-08")),
      menuService(30, "2026-10-09"),
    ];
    const { screen } = await renderRoute("/staff", sessionCache("staff", services));
    const aristide = screen.getByRole("region", { name: "Aristide" });
    const pedagogique = screen.getByRole("region", { name: "Restaurant Pédagogique" });

    await expect.element(aristide.getByRole("listitem")).toHaveLength(1);
    await expect
      .element(aristide.getByRole("link", { name: "mercredi 7 octobre 2026" }))
      .toBeVisible();
    await expect.element(aristide.getByText("Plats à emporter")).toBeVisible();

    const rows = pedagogique.getByRole("listitem");
    await expect.element(rows).toHaveLength(3);
    await expect
      .element(rows.nth(0).getByRole("link", { name: "mardi 6 octobre 2026" }))
      .toBeVisible();
    await expect.element(rows.nth(0).getByText("22 / 30 réservés")).toBeVisible();
    await expect.element(rows.nth(0).getByText("Bientôt complet")).toBeVisible();
    await expect.element(rows.nth(1).getByText("Annulé")).toBeVisible();
    await expect.element(rows.nth(1).getByText(/réservé/u)).not.toBeInTheDocument();
    await expect.element(rows.nth(2).getByText("30 / 30 réservés")).toBeVisible();
    await expect.element(rows.nth(2).getByText("Complet")).toBeVisible();
  });

  it("says so for a restaurant without a coming service", async () => {
    const { screen } = await renderRoute("/staff", sessionCache("admin", [itemsService()]));
    const pedagogique = screen.getByRole("region", { name: "Restaurant Pédagogique" });
    await expect.element(pedagogique.getByText("Aucun jour ouvert à venir.")).toBeVisible();
    await expect
      .element(screen.getByRole("region", { name: "Aristide" }).getByRole("listitem"))
      .toHaveLength(1);
  });

  it("leads from a service to its staff page", async () => {
    const cache = cacheWithDay("pedagogique", "2026-10-06", menuService());
    const { screen, router } = await renderRoute("/staff", cache);
    await screen.getByRole("link", { name: "mardi 6 octobre 2026" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/pedagogique/2026-10-06");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" }))
      .toBeVisible();
  });

  it("leads from each restaurant to the form that opens a day", async () => {
    const { screen, router } = await renderRoute("/staff", sessionCache("staff"));
    await screen
      .getByRole("region", { name: "Restaurant Pédagogique" })
      .getByRole("link", { name: "Ouvrir un jour" })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/pedagogique/open");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Ouvrir un jour" }))
      .toBeVisible();
  });
});

describe("page that opens a day", () => {
  const date = (screen: Awaited<ReturnType<typeof renderRoute>>["screen"]) =>
    screen.getByRole("button", { name: "Date", exact: true });

  it("offers the first day the restaurant has not opened, with its prices", async () => {
    // Today and tomorrow are taken at the Restaurant Pédagogique; Aristide's day does not count.
    const services = [menuService(3, "2026-10-05"), menuService(3, "2026-10-06"), itemsService()];
    const { screen } = await renderRoute(
      "/staff/pedagogique/open",
      sessionCache("staff", services),
    );
    await expect
      .element(screen.getByRole("main").getByText("Restaurant Pédagogique"))
      .toBeVisible();
    await expect.element(date(screen)).toHaveTextContent("mercredi 7 octobre 2026");
    await expect
      .element(screen.getByRole("button", { name: "Jour", exact: true }))
      .toHaveTextContent("mercredi 7 octobre 2026");
    await expect.element(screen.getByLabelText("Heure")).toHaveValue("10:00");
    for (const price of ["4,95 €", "6,10 €", "9,90 €"]) {
      await expect.element(screen.getByText(price)).toBeVisible();
    }
  });

  it.each([
    ["a day asked by the link", "?date=2026-10-15", "jeudi 15 octobre 2026"],
    ["today for a damaged link", "?date=soon", "lundi 5 octobre 2026"],
    ["today for a past day", "?date=2026-10-01", "lundi 5 octobre 2026"],
  ])("starts on %s", async (_, search, day) => {
    const { screen } = await renderRoute(`/staff/aristide/open${search}`, sessionCache("staff"));
    await expect.element(date(screen)).toHaveTextContent(day);
  });

  it("refuses a day that is already open before sending anything", async () => {
    const cache = sessionCache("staff", [menuService(3, "2026-10-08")]);
    const { screen } = await renderRoute("/staff/pedagogique/open?date=2026-10-08", cache);
    await screen.getByRole("button", { name: "Ouvrir ce jour" }).click();
    await expect
      .element(
        screen.getByText("Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour."),
      )
      .toBeVisible();
    await expect.element(screen.getByText("Indiquez le menu du jour.")).toBeVisible();
  });
});

describe("staff page of a day", () => {
  it("shows what the service was opened with", async () => {
    const cache = cacheWithDay("pedagogique", "2026-10-06", menuService());
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", cache);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" }))
      .toBeVisible();
    const main = screen.getByRole("main");
    await expect.element(main.getByText("Restaurant Pédagogique")).toBeVisible();
    await expect.element(main.getByText("22 / 30 réservés")).toBeVisible();
    await expect.element(main.getByText("Automne")).toBeVisible();
    await expect
      .element(main.getByText("Velouté de potimarron, suprême de volaille, tarte fine"))
      .toBeVisible();
    await expect.element(main.getByText("Le mardi 6 octobre 2026 à 10:00")).toBeVisible();
    await expect.element(main.getByText("4,95 €")).toBeVisible();
    await expect
      .element(main.getByRole("link", { name: "Ouvrir ce jour" }))
      .not.toBeInTheDocument();
    await expect
      .element(main.getByRole("link", { name: "Voir la page publique" }))
      .toHaveAttribute("href", expect.stringMatching(/\/pedagogique\/2026-10-06$/u));
  });

  it("says that a cancelled service is cancelled", async () => {
    const cache = cacheWithDay("pedagogique", "2026-10-06", cancelled(menuService()));
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", cache);
    await expect.element(screen.getByText("Ce service est annulé.")).toBeVisible();
  });

  it("shows a takeaway service without seats", async () => {
    const cache = cacheWithDay("aristide", "2026-10-07", itemsService());
    const { screen } = await renderRoute("/staff/aristide/2026-10-07", cache);
    await expect.element(screen.getByText("Plats à emporter : 3 plats.")).toBeVisible();
    await expect.element(screen.getByText("Retrait entre 12 h et 13 h.")).toBeVisible();
    await expect.element(screen.getByText(/réservé/u)).not.toBeInTheDocument();
  });

  it("offers to open a coming day that has no service", async () => {
    const cache = cacheWithDay("aristide", "2026-10-06", null);
    const { screen, router } = await renderRoute("/staff/aristide/2026-10-06", cache);
    await expect
      .element(screen.getByText("Ce restaurant n'est pas ouvert ce jour-là."))
      .toBeVisible();
    await screen.getByRole("link", { name: "Ouvrir ce jour" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/aristide/open");
    expect(router.state.location.searchStr).toBe("?date=2026-10-06");
    await expect
      .element(screen.getByRole("button", { name: "Date", exact: true }))
      .toHaveTextContent("mardi 6 octobre 2026");
  });

  it("does not offer to open a past day", async () => {
    const cache = cacheWithDay("aristide", "2026-10-02", null);
    const { screen } = await renderRoute("/staff/aristide/2026-10-02", cache);
    await expect
      .element(screen.getByText("Ce restaurant n'est pas ouvert ce jour-là."))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Ouvrir ce jour" }))
      .not.toBeInTheDocument();
  });

  it.each(["/staff/aristide/2026-02-31", "/staff/nowhere/2026-10-06"])(
    "%s is not found",
    async (url) => {
      const { screen } = await renderRoute(url, sessionCache("staff"));
      await expect
        .element(screen.getByRole("heading", { level: 1, name: "Page introuvable" }))
        .toBeVisible();
    },
  );
});
