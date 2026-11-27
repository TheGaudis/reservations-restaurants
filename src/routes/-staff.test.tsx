import type { QueryClient } from "@tanstack/react-query";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { serviceQuery, type MenuService } from "@/features/services/services-query";
import { stripRange } from "@/features/staff/browse";
import {
  staffDaysQuery,
  staffServiceQuery,
  type StaffService,
} from "@/features/staff/staff-service-query";
import { TEST_NOW } from "@/test/clock";
import { mockMutations } from "@/test/mutations";
import { renderRoute } from "@/test/render";
import { aristideService, itemsService, menuService } from "@/test/services";
import { sessionCache, withDrafts } from "@/test/session";
import {
  itemsDraft,
  itemsStaffService,
  listed,
  menuDraft,
  SAMPLE_BOOKINGS,
  staffBooking,
  staffItem,
  staffService,
} from "@/test/staff-services";

// The loaders read « today » and « now » from the clock.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

const cancelled = (service: MenuService): MenuService => ({ ...service, status: "cancelled" });

/** Fills what a staff page of a day preloads for staff: the service with its bookings, or `null`. */
function withStaffView(
  cache: QueryClient,
  restaurant: string,
  date: string,
  service: MenuService | null,
): QueryClient {
  cache.setQueryData(
    staffServiceQuery(restaurant, date).queryKey,
    service === null ? null : staffService(service),
  );
  return cache;
}

/** Staff signed in, three coming services; the first is cancelled, so the next is the pedagogique of 6 October. */
function staffWithServices(role: "staff" | "admin" = "staff") {
  const services = [
    cancelled(menuService(3, "2026-10-05")),
    menuService(22, "2026-10-06"),
    aristideService(),
  ];
  const cache = sessionCache(role, services);
  withStaffView(cache, "pedagogique", "2026-10-06", menuService(22, "2026-10-06"));
  return cache;
}

describe("staff navigation", () => {
  const day = "/staff/pedagogique/2026-10-06";

  it("shows no tabs to a staff member, who has the planning alone", async () => {
    const { screen } = await renderRoute(day, staffWithServices());
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("navigation", { name: "Espace équipe" }))
      .not.toBeInTheDocument();
  });

  it.each([
    ["the planning", "/staff"],
    ["the page that creates a day", "/staff/open"],
    ["a day", day],
    ["a page under a day", `${day}/edit`],
  ])("marks « Planning » as the current tab of an admin on %s", async (_, url) => {
    const { screen } = await renderRoute(url, staffWithServices("admin"));
    const nav = screen.getByRole("navigation", { name: "Espace équipe" });
    await expect
      .element(nav.getByRole("link", { name: "Planning" }))
      .toHaveAttribute("aria-current", "page");
    await expect
      .element(nav.getByRole("link", { name: "Comptes" }))
      .not.toHaveAttribute("aria-current");
    await expect
      .element(
        screen
          .getByRole("navigation", { name: "Navigation principale" })
          .getByRole("link", { name: "Équipe" }),
      )
      .toHaveAttribute("aria-current", "page");
  });

  it("links an admin to the accounts, to the restaurants and back to the planning", async () => {
    const { screen, router } = await renderRoute(day, staffWithServices("admin"));
    const nav = screen.getByRole("navigation", { name: "Espace équipe" });
    await nav.getByRole("link", { name: "Comptes" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/users");
    await expect
      .element(nav.getByRole("link", { name: "Comptes" }))
      .toHaveAttribute("aria-current", "page");
    await expect
      .element(nav.getByRole("link", { name: "Planning" }))
      .not.toHaveAttribute("aria-current");
    await nav.getByRole("link", { name: "Restaurants" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/restaurants");
    await nav.getByRole("link", { name: "Planning" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff");
  });

  it.each([
    ["edit", "Modifier le service"],
    ["cancel", "Annuler le service ?"],
    ["add", "Ajouter une réservation"],
    ["print", "Imprimer les feuilles du service"],
  ])("leads from the page %s back up to its day, which it names once", async (sub, title) => {
    const { screen, router } = await renderRoute(`${day}/${sub}`, staffWithServices());
    await expect.element(screen.getByRole("heading", { level: 1, name: title })).toBeVisible();
    const back = screen.getByRole("link", {
      name: "Retour au mardi 6 octobre 2026, Restaurant Pédagogique",
    });
    await expect.element(back).toHaveTextContent("mar. 6 oct. · Restaurant Pédagogique");
    await expect
      .element(screen.getByRole("main").getByText(/· mardi 6 octobre 2026$/u))
      .not.toBeInTheDocument();
    await back.click();
    await expect.poll(() => router.state.location.pathname).toBe(day);
  });
});

describe("the staff area for someone who is not staff", () => {
  it("sends a visitor to sign in, and back", async () => {
    const { router } = await renderRoute("/staff", sessionCache(null, [menuService()]));
    await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
    expect(router.state.location.search).toEqual({ redirect: "/staff" });
  });

  it.each(["/staff", "/staff/pedagogique/2026-10-06"])(
    "tells a user that %s is reserved, without asking the server for the bookings",
    async (url) => {
      const { screen, queryClient } = await renderRoute(url, sessionCache("user", [menuService()]));
      await expect
        .element(screen.getByRole("heading", { level: 1, name: "Accès réservé" }))
        .toBeVisible();
      await expect
        .element(screen.getByRole("navigation", { name: "Espace équipe" }))
        .not.toBeInTheDocument();
      expect(
        queryClient.getQueryState(staffServiceQuery("pedagogique", "2026-10-06").queryKey),
      ).toBeUndefined();
    },
  );
});

describe("staff page of a service", () => {
  it("shows the totals first, then the bookings", async () => {
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", staffWithServices());
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" }))
      .toBeVisible();
    await expect.element(main.getByText("Restaurant Pédagogique", { exact: true })).toBeVisible();
    // Sample bookings: 2 staff, 1 student, 1 student and 2 externals; one cancelled booking of 4.
    await expect.element(main.getByText("6 / 30 réservés")).toBeVisible();
    const counts = main.getByRole("definition");
    await expect.element(counts.nth(0)).toHaveTextContent("2");
    await expect.element(counts.nth(1)).toHaveTextContent("2");
    await expect.element(counts.nth(2)).toHaveTextContent("2");
    await expect.element(counts.nth(3)).toHaveTextContent("2");

    const bookings = main.getByRole("region", { name: "Réservations" });
    const rows = bookings.getByRole("listitem");
    await expect.element(rows).toHaveLength(3);
    for (const [row, texts] of [
      [0, ["Alex Durand", "2 couverts", "2 personnels"]],
      [1, ["Émile Roux", "2 MHR", "1 couvert", "Allergie aux noix"]],
      [
        2,
        [
          "Zoé Petit",
          "1 CAP",
          "3 couverts",
          "1 élève · 2 extérieurs",
          "Sans gluten pour les deux invités",
        ],
      ],
    ] as const) {
      for (const text of texts) {
        await expect.element(rows.nth(row).getByText(text, { exact: true })).toBeVisible();
      }
    }
    await expect.element(bookings.getByText("1 réservation annulée")).toBeVisible();
    await expect.element(bookings.getByText("Bruno Leroy")).not.toBeVisible();
  });

  it("shows the days around as a strip, the shown one marked, each leading to its staff page", async () => {
    const cache = staffWithServices();
    withStaffView(cache, "aristide", "2026-10-07", aristideService());
    const { screen, router } = await renderRoute("/staff/pedagogique/2026-10-06", cache);
    const strip = screen.getByRole("navigation", { name: "Jours proches" });
    await expect
      .element(
        strip.getByRole("link", { name: "lundi 5 octobre 2026, Restaurant Pédagogique : annulé" }),
      )
      .toBeVisible();
    await expect
      .element(
        strip.getByRole("link", {
          name: "mardi 6 octobre 2026, Restaurant Pédagogique : 22 / 30 réservés",
        }),
      )
      .toHaveAttribute("aria-current", "page");
    await strip
      .getByRole("link", { name: "mercredi 7 octobre 2026, Aristide : 3 / 30 réservés" })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/aristide/2026-10-07");
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("heading", { level: 1, name: "mercredi 7 octobre 2026" }))
      .toBeVisible();
    await expect.element(main.getByText("Aristide", { exact: true })).toBeVisible();
  });

  it("pins no service on the planning when none is published, and lists the drafts", async () => {
    const draft = menuDraft();
    const cache = withDrafts(sessionCache("staff", [cancelled(aristideService())]), [
      listed(draft),
    ]);
    const { screen, router } = await renderRoute("/staff", cache);
    const main = screen.getByRole("main");
    await expect.element(main.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
    await expect.element(main.getByRole("link", { name: /^Prochain/u })).not.toBeInTheDocument();
    await main
      .getByRole("link", { name: /^jeudi 8 octobre 2026, Restaurant Pédagogique : brouillon/u })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/pedagogique/2026-10-08");
  });
});

describe("staff page of a day", () => {
  it("shows the bookings and what the service was opened with", async () => {
    const cache = withStaffView(
      sessionCache("staff", [menuService()]),
      "pedagogique",
      "2026-10-06",
      menuService(),
    );
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", cache);
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" }))
      .toBeVisible();
    await expect.element(main.getByText("Restaurant Pédagogique", { exact: true })).toBeVisible();
    await expect.element(main.getByText("Allergie aux noix")).toBeVisible();
    await expect.element(main.getByText("Automne")).toBeVisible();
    await expect
      .element(main.getByText("Velouté de potimarron, suprême de volaille, tarte fine"))
      .toBeVisible();
    await expect.element(main.getByText("Le mardi 6 octobre 2026 à 10:00")).toBeVisible();
    await expect.element(main.getByText("4,95 €")).toBeVisible();
    await expect
      .element(main.getByRole("link", { name: "Voir la page publique" }))
      .toHaveAttribute("href", expect.stringMatching(/\/pedagogique\/2026-10-06$/u));
  });

  it("says that a service has no booking yet", async () => {
    const cache = sessionCache("staff", [menuService(0)]);
    cache.setQueryData(
      staffServiceQuery("pedagogique", "2026-10-06").queryKey,
      staffService(menuService(0), []),
    );
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", cache);
    await expect.element(screen.getByText("Aucune réservation pour l'instant.")).toBeVisible();
    await expect.element(screen.getByText("0 / 30 réservé")).toBeVisible();
  });

  it("names a booking whose account was removed", async () => {
    const cache = sessionCache("staff", [menuService(1)]);
    cache.setQueryData(
      staffServiceQuery("pedagogique", "2026-10-06").queryKey,
      staffService(menuService(1), [staffBooking(null, { className: null })]),
    );
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", cache);
    await expect.element(screen.getByText("Compte supprimé")).toBeVisible();
  });

  it("says that a cancelled service is cancelled", async () => {
    const cache = withStaffView(
      sessionCache("staff", [cancelled(menuService())]),
      "pedagogique",
      "2026-10-06",
      cancelled(menuService()),
    );
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", cache);
    await expect.element(screen.getByText("Ce service est annulé.")).toBeVisible();
  });

  it("offers to create a coming day that has no service, for its restaurant", async () => {
    const cache = withStaffView(sessionCache("staff"), "aristide", "2026-10-06", null);
    const { screen, router } = await renderRoute("/staff/aristide/2026-10-06", cache);
    await expect
      .element(screen.getByText("Ce restaurant n'est pas ouvert ce jour-là."))
      .toBeVisible();
    await screen.getByRole("main").getByRole("link", { name: "Créer ce jour" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/open");
    expect(router.state.location.search).toEqual({ restaurant: "aristide", date: "2026-10-06" });
    await expect.element(screen.getByRole("radio", { name: "Aristide" })).toBeChecked();
    await expect
      .element(screen.getByRole("button", { name: "mardi 6 octobre 2026" }))
      .toHaveAttribute("aria-pressed", "true");
  });

  it("does not offer to create a past day", async () => {
    const cache = withStaffView(sessionCache("staff"), "aristide", "2026-10-02", null);
    const strip = stripRange("2026-10-02");
    cache.setQueryData(staffDaysQuery(strip.from, strip.to).queryKey, []);
    const { screen } = await renderRoute("/staff/aristide/2026-10-02", cache);
    await expect
      .element(screen.getByText("Ce restaurant n'est pas ouvert ce jour-là."))
      .toBeVisible();
    await expect
      .element(screen.getByRole("main").getByRole("link", { name: "Créer ce jour" }))
      .not.toBeInTheDocument();
  });

  it.each([
    ["an unknown restaurant", "/staff/nowhere/2026-10-06"],
    ["a segment that is not a day", "/staff/pedagogique/soon"],
    ["a restaurant without a day", "/staff/pedagogique"],
  ])("is not found for %s", async (_, url) => {
    const { screen } = await renderRoute(url, sessionCache("staff"));
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Page introuvable" }))
      .toBeVisible();
  });
});

describe("page that creates a day", () => {
  type Screen = Awaited<ReturnType<typeof renderRoute>>["screen"];
  const chosen = (screen: Screen) => screen.getByText(/^(Aucun jour choisi\.|\d+ jours? :)$/u);

  it("asks for the restaurant when the link names none", async () => {
    const { screen } = await renderRoute("/staff/open", sessionCache("staff"));
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Nouveau jour" }))
      .toBeVisible();
    await expect.element(screen.getByRole("radio", { name: "Aristide" })).not.toBeChecked();
    await screen.getByRole("button", { name: "Créer le brouillon" }).click();
    await expect.element(screen.getByText("Choisissez le restaurant.")).toBeVisible();
  });

  it("starts on the day asked by the link, in its month", async () => {
    const { screen } = await renderRoute(
      "/staff/open?restaurant=aristide&date=2026-11-12",
      sessionCache("staff"),
    );
    await expect.element(screen.getByText("Novembre 2026")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "jeudi 12 novembre 2026" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect.element(chosen(screen)).toHaveTextContent("1 jour :");
  });

  it.each([
    ["a damaged link", "?restaurant=aristide&date=soon"],
    ["a past day", "?restaurant=aristide&date=2026-10-01"],
  ])("starts without a day for %s", async (_, search) => {
    const { screen } = await renderRoute(`/staff/open${search}`, sessionCache("staff"));
    await expect.element(chosen(screen)).toHaveTextContent("Aucun jour choisi.");
  });

  it("shows a day the restaurant already has, a draft included, as taken and does not choose it", async () => {
    const draft = { ...listed(menuDraft()), date: "2026-11-12" };
    const cache = withDrafts(sessionCache("staff"), [draft]);
    const { screen } = await renderRoute(
      "/staff/open?restaurant=pedagogique&date=2026-11-12",
      cache,
    );
    // Its month is shown, though it is not chosen.
    await expect.element(screen.getByText("Novembre 2026")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "jeudi 12 novembre 2026, déjà pris" }))
      .toHaveAttribute("aria-disabled", "true");
    await expect.element(chosen(screen)).toHaveTextContent("Aucun jour choisi.");
  });

  it("creates one draft and leads to its page", async () => {
    const calls = mockMutations(() => ["service-items-2026-10-09"]);
    const cache = sessionCache("staff");
    cache.setQueryData(staffServiceQuery("aristide", "2026-10-09").queryKey, itemsDraft());
    const { screen, router } = await renderRoute(
      "/staff/open?restaurant=aristide&date=2026-10-09",
      cache,
    );
    await screen.getByRole("radio", { name: "Plats à emporter" }).click();
    await screen.getByRole("button", { name: "Créer le brouillon" }).click();
    await expect
      .poll(() => calls)
      .toEqual([
        ["services:createDrafts", { restaurant: "aristide", dates: ["2026-10-09"], mode: "items" }],
      ]);
    await expect.poll(() => router.state.location.pathname).toBe("/staff/aristide/2026-10-09");
    await expect.element(screen.getByText("Brouillon : invisible pour les usagers")).toBeVisible();
  });

  it.each([
    ["the list, on the first day", "", {}, "day-2026-10-14"],
    ["the month, on the first day", "&view=month", { view: "month", on: "2026-10-14" }, ""],
  ])("creates several drafts at once and leads to %s", async (_, view, search, hash) => {
    const calls = mockMutations(() => ["a", "b"]);
    const { screen, router } = await renderRoute(
      `/staff/open?restaurant=aristide&date=2026-10-14${view}`,
      sessionCache("staff"),
    );
    await screen.getByRole("button", { name: "vendredi 16 octobre 2026" }).click();
    await screen.getByRole("button", { name: "Créer 2 brouillons" }).click();
    await expect
      .poll(() => calls)
      .toEqual([
        [
          "services:createDrafts",
          { restaurant: "aristide", dates: ["2026-10-14", "2026-10-16"], mode: "menu" },
        ],
      ]);
    await expect.poll(() => router.state.location.pathname).toBe("/staff");
    expect(router.state.location.search).toEqual(search);
    expect(router.state.location.hash).toBe(hash);
    await expect.element(screen.getByText("2 brouillons créés.").first()).toBeVisible();
  });

  it("names the days the server refused, and stays", async () => {
    mockMutations(() => {
      throw new ConvexError({
        code: "datesRefused",
        dates: [{ date: "2026-10-16", reason: "alreadyOpen" }],
      });
    });
    const { screen, router } = await renderRoute(
      "/staff/open?restaurant=aristide&date=2026-10-14",
      sessionCache("staff"),
    );
    await screen.getByRole("button", { name: "vendredi 16 octobre 2026" }).click();
    await screen.getByRole("button", { name: "Créer 2 brouillons" }).click();
    await expect
      .element(screen.getByText("Ce restaurant a déjà un service le ven. 16 oct. : retirez-le."))
      .toBeVisible();
    expect(router.state.location.pathname).toBe("/staff/open");
  });
});

describe("the page of a draft", () => {
  const day = "/staff/pedagogique/2026-10-08";
  const withDraft = (draft: StaffService) => {
    const cache = withDrafts(sessionCache("staff"), [listed(draft)]);
    cache.setQueryData(staffServiceQuery(draft.restaurant, draft.date).queryKey, draft);
    return cache;
  };

  it("says it is a draft and what it lacks, without bookings, printing, cancelling nor public page", async () => {
    const { screen } = await renderRoute(day, withDraft(menuDraft()));
    const main = screen.getByRole("main");
    const panel = main.getByRole("region", { name: "Brouillon : invisible pour les usagers" });
    await expect.element(panel.getByText("Ajoutez le menu")).toBeVisible();
    await expect.element(panel.getByText("Indiquez le nombre de couverts")).toBeVisible();
    await expect.element(panel.getByRole("button", { name: "Publier" })).toBeDisabled();
    for (const name of [
      "Ajouter une réservation",
      "Imprimer",
      "Annuler le service",
      "Voir la page publique",
    ]) {
      await expect.element(main.getByRole("link", { name })).not.toBeInTheDocument();
    }
    await expect
      .element(main.getByRole("region", { name: "Réservations" }))
      .not.toBeInTheDocument();
    await expect.element(main.getByText("Pas encore indiqué")).toBeVisible();
    await expect.element(main.getByRole("link", { name: "Modifier le service" })).toBeVisible();
  });

  it("marks the draft in the strip", async () => {
    const { screen } = await renderRoute(day, withDraft(menuDraft()));
    await expect
      .element(
        screen
          .getByRole("navigation", { name: "Jours proches" })
          .getByRole("link", { name: "jeudi 8 octobre 2026, Restaurant Pédagogique : brouillon" }),
      )
      .toHaveAttribute("aria-current", "page");
  });

  it("publishes a draft that lacks nothing", async () => {
    const calls = mockMutations();
    const draft = menuDraft({ menu: "Velouté", capacity: 24 });
    const { screen } = await renderRoute(day, withDraft(draft));
    await screen.getByRole("button", { name: "Publier" }).click();
    await expect.poll(() => calls).toEqual([["services:publish", { serviceId: draft.id }]]);
    await expect.element(screen.getByText("Jour publié : les usagers le voient.")).toBeVisible();
  });

  it("shows a refusal of the server under the buttons", async () => {
    mockMutations(() => {
      throw new ConvexError({ code: "pastDate" });
    });
    const { screen } = await renderRoute(
      day,
      withDraft(menuDraft({ menu: "Velouté", capacity: 24 })),
    );
    await screen.getByRole("button", { name: "Publier" }).click();
    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Choisissez la date d'aujourd'hui ou une date ultérieure.");
  });

  it.each([
    ["the list", "", {}, "day-2026-10-08"],
    ["the month", "?view=month", { view: "month", on: "2026-10-08" }, ""],
  ])(
    "discards a draft after a second tap, and leads to the planning on its date, in %s",
    async (_, search, expected, hash) => {
      const calls = mockMutations();
      const draft = menuDraft();
      const { screen, router } = await renderRoute(`${day}${search}`, withDraft(draft));
      await screen.getByRole("button", { name: "Supprimer le brouillon" }).click();
      await screen
        .getByRole("button", { name: "Supprimer ce brouillon et tout ce qu'il contient ?" })
        .click();
      await expect.poll(() => calls).toEqual([["services:discardDraft", { serviceId: draft.id }]]);
      await expect.poll(() => router.state.location.pathname).toBe("/staff");
      expect(router.state.location.search).toEqual(expected);
      expect(router.state.location.hash).toBe(hash);
    },
  );

  it("manages the items of a takeaway draft, without orders", async () => {
    const draft = itemsDraft([staffItem("Lasagnes", { stock: 10 })]);
    const { screen } = await renderRoute("/staff/aristide/2026-10-09", withDraft(draft));
    const main = screen.getByRole("main");
    await expect.element(main.getByRole("button", { name: "Publier" })).toBeEnabled();
    await expect.element(main.getByRole("link", { name: "Modifier Lasagnes" })).toBeVisible();
    await expect.element(main.getByRole("link", { name: "Ajouter un plat" })).toBeVisible();
    await expect.element(main.getByRole("link", { name: "Modifier le jour" })).toBeVisible();
    await expect.element(main.getByRole("region", { name: "Commandes" })).not.toBeInTheDocument();
  });

  it("lets the edit page keep an empty menu, and offers the menus of past days", async () => {
    const cache = withDraft(menuDraft());
    const { screen } = await renderRoute(`${day}/edit`, cache);
    await expect.element(screen.getByRole("textbox", { name: "Menu du jour" })).toHaveValue("");
    await expect.element(screen.getByText(/Ce jour est un brouillon/u)).toBeVisible();
  });

  it.each([
    ["adding a booking", "add"],
    ["printing", "print"],
    ["cancelling", "cancel"],
  ])("says that %s waits for the draft to be published", async (_, page) => {
    const { screen } = await renderRoute(`${day}/${page}`, withDraft(menuDraft()));
    await expect
      .element(
        screen.getByText("Ce jour est encore un brouillon : publiez-le d'abord, depuis sa page."),
      )
      .toBeVisible();
  });

  it("shows the public page of a draft as a day without service, with the way to its staff page for staff", async () => {
    const cache = withDraft(menuDraft());
    cache.setQueryData(serviceQuery("pedagogique", "2026-10-08").queryKey, null);
    const { screen, router } = await renderRoute("/pedagogique/2026-10-08", cache);
    await expect.element(screen.getByText("Le restaurant n'ouvre pas ce jour-là.")).toBeVisible();
    await screen.getByRole("link", { name: "Gérer" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(day);
  });
});

describe("a published day nobody booked", () => {
  it("can go back to draft", async () => {
    const calls = mockMutations();
    const cache = sessionCache("staff", [menuService(0)]);
    cache.setQueryData(
      staffServiceQuery("pedagogique", "2026-10-06").queryKey,
      staffService(menuService(0), []),
    );
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", cache);
    await screen.getByRole("button", { name: "Repasser en brouillon" }).click();
    await expect
      .poll(() => calls)
      .toEqual([["services:unpublish", { serviceId: menuService(0).id }]]);
  });

  it("cannot once somebody booked, even if they cancelled since", async () => {
    const cache = sessionCache("staff", [menuService(0)]);
    cache.setQueryData(
      staffServiceQuery("pedagogique", "2026-10-06").queryKey,
      staffService(menuService(0), [staffBooking("Zoé Petit", { status: "cancelled" })]),
    );
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", cache);
    await expect.element(screen.getByRole("link", { name: "Modifier le service" })).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Repasser en brouillon" }))
      .not.toBeInTheDocument();
  });
});

describe("page that edits a service", () => {
  const url = "/staff/pedagogique/2026-10-06/edit";

  it("is reached from the staff page of the day, and leads back to it once saved", async () => {
    const cache = withStaffView(
      sessionCache("staff", [menuService()]),
      "pedagogique",
      "2026-10-06",
      menuService(),
    );
    const { screen, router } = await renderRoute("/staff/pedagogique/2026-10-06", cache);
    await screen.getByRole("link", { name: "Modifier le service" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(url);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Modifier le service" }))
      .toBeVisible();
    await expect
      .element(
        screen.getByRole("link", {
          name: "Retour au mardi 6 octobre 2026, Restaurant Pédagogique",
        }),
      )
      .toBeVisible();
    await expect
      .element(screen.getByText("Restaurant Pédagogique · mardi 6 octobre 2026"))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("textbox", { name: "Menu du jour" }))
      .toHaveValue("Velouté de potimarron, suprême de volaille, tarte fine");
    await screen.getByRole("link", { name: "Annuler" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/pedagogique/2026-10-06");
  });

  it("offers no change to a cancelled service", async () => {
    const cache = withStaffView(
      sessionCache("staff", [cancelled(menuService())]),
      "pedagogique",
      "2026-10-06",
      cancelled(menuService()),
    );
    const { screen } = await renderRoute(url, cache);
    await expect
      .element(screen.getByText("Ce service est annulé : il ne peut plus être modifié."))
      .toBeVisible();
    await expect
      .element(screen.getByRole("textbox", { name: "Menu du jour" }))
      .not.toBeInTheDocument();
  });

  it("says when the restaurant does not open that day", async () => {
    const cache = withStaffView(sessionCache("staff"), "pedagogique", "2026-10-06", null);
    const { screen } = await renderRoute(url, cache);
    await expect
      .element(screen.getByText("Ce restaurant n'est pas ouvert ce jour-là."))
      .toBeVisible();
  });

  it("tells a user that it is reserved, without asking the server for the bookings", async () => {
    const { screen, queryClient } = await renderRoute(url, sessionCache("user", [menuService()]));
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Accès réservé" }))
      .toBeVisible();
    expect(
      queryClient.getQueryState(staffServiceQuery("pedagogique", "2026-10-06").queryKey),
    ).toBeUndefined();
  });
});

describe("bookings by hand", () => {
  const day = "/staff/pedagogique/2026-10-06";
  const withBookings = (service: MenuService, bookings = SAMPLE_BOOKINGS) => {
    const cache = sessionCache("staff", [service]);
    cache.setQueryData(
      staffServiceQuery("pedagogique", "2026-10-06").queryKey,
      staffService(service, bookings),
    );
    return cache;
  };

  it("adds a booking from the staff page of the day, and leads back to it", async () => {
    const { screen, router } = await renderRoute(day, withBookings(menuService()));
    await screen.getByRole("link", { name: "Ajouter une réservation" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(`${day}/add`);
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("heading", { level: 1, name: "Ajouter une réservation" }))
      .toBeVisible();
    await expect
      .element(
        main.getByRole("link", { name: "Retour au mardi 6 octobre 2026, Restaurant Pédagogique" }),
      )
      .toBeVisible();
    await expect
      .element(main.getByText("Restaurant Pédagogique · mardi 6 octobre 2026"))
      .not.toBeInTheDocument();
    await expect.element(main.getByRole("textbox", { name: "Nom et prénom" })).toHaveValue("");
    await main.getByRole("link", { name: "Annuler" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(day);
  });

  it("changes a booking from its row", async () => {
    const typed = staffBooking("Zoé Petit", { typed: true, className: "1 CAP" });
    const { screen, router } = await renderRoute(day, withBookings(menuService(), [typed]));
    await screen.getByRole("link", { name: "Modifier la réservation de Zoé Petit" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(`${day}/bookings/${typed.id}`);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Modifier une réservation" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("textbox", { name: "Nom et prénom" }))
      .toHaveValue("Zoé Petit");
  });

  it("arms the cancellation of a booking, naming the person", async () => {
    const { screen } = await renderRoute(day, withBookings(menuService()));
    const row = screen.getByRole("listitem").filter({ hasText: "Zoé Petit" });
    await row.getByRole("button", { name: "Annuler" }).click();
    await expect
      .element(row.getByRole("button", { name: "Annuler la réservation de Zoé Petit ?" }))
      .toBeVisible();
  });

  it("offers neither on a cancelled service", async () => {
    const { screen } = await renderRoute(day, withBookings(cancelled(menuService())));
    await expect.element(screen.getByText("Ce service est annulé.")).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Ajouter une réservation" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("link", { name: /^Modifier la réservation/u }))
      .not.toBeInTheDocument();
  });

  it("says that a cancelled service takes no booking", async () => {
    const { screen } = await renderRoute(`${day}/add`, withBookings(cancelled(menuService())));
    await expect
      .element(screen.getByText("Ce service est annulé : il ne prend plus de réservation."))
      .toBeVisible();
  });

  it("says when the booking to change is gone", async () => {
    const { screen } = await renderRoute(`${day}/bookings/unknown`, withBookings(menuService()));
    await expect
      .element(screen.getByText("Cette réservation n'existe plus ou a été annulée."))
      .toBeVisible();
  });

  it.each(["add", "bookings/booking-Zoé Petit-active"])(
    "tells a user that %s is reserved, without asking the server for the bookings",
    async (path) => {
      const { screen, queryClient } = await renderRoute(
        `${day}/${path}`,
        sessionCache("user", [menuService()]),
      );
      await expect
        .element(screen.getByRole("heading", { level: 1, name: "Accès réservé" }))
        .toBeVisible();
      expect(
        queryClient.getQueryState(staffServiceQuery("pedagogique", "2026-10-06").queryKey),
      ).toBeUndefined();
    },
  );
});

describe("cancelling a service", () => {
  const day = "/staff/pedagogique/2026-10-06";

  it("says how many bookings it cancels, with buttons named after the outcome", async () => {
    const { screen, router } = await renderRoute(
      day,
      withStaffView(
        sessionCache("staff", [menuService()]),
        "pedagogique",
        "2026-10-06",
        menuService(),
      ),
    );
    await screen.getByRole("link", { name: "Annuler le service" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(`${day}/cancel`);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Annuler le service ?" }))
      .toBeVisible();
    // Sample bookings: three active ones, six seats.
    await expect
      .element(
        screen.getByText(
          "Annuler ce service annule aussi ses 3 réservations en cours (6 couverts).",
        ),
      )
      .toBeVisible();
    await expect
      .element(
        screen.getByText(
          "Les personnes qui ont un compte sont prévenues par e-mail. Les noms saisis à la main ne le sont pas : prévenez-les vous-même.",
        ),
      )
      .toBeVisible();
    await expect.element(screen.getByRole("button", { name: "Annuler le service" })).toBeVisible();
    await screen.getByRole("link", { name: "Garder le service" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(day);
  });

  it("says when nobody booked", async () => {
    const cache = sessionCache("staff", [menuService(0)]);
    cache.setQueryData(
      staffServiceQuery("pedagogique", "2026-10-06").queryKey,
      staffService(menuService(0), []),
    );
    const { screen } = await renderRoute(`${day}/cancel`, cache);
    await expect.element(screen.getByText("Personne n'a réservé ce service.")).toBeVisible();
    await expect
      .element(screen.getByText(/^Les personnes qui ont un compte/u))
      .not.toBeInTheDocument();
  });

  it.each([
    ["a cancelled service", cancelled(menuService()), "Ce service est déjà annulé."],
    ["a past service", menuService(3, "2026-10-02"), "Ce service est passé : il ne s'annule plus."],
  ])("offers nothing for %s", async (_, service, message) => {
    const cache = withStaffView(
      sessionCache("staff", [service]),
      "pedagogique",
      service.date,
      service,
    );
    const { screen } = await renderRoute(`/staff/pedagogique/${service.date}`, cache);
    await expect.element(screen.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Annuler le service" }))
      .not.toBeInTheDocument();
    const page = await renderRoute(`/staff/pedagogique/${service.date}/cancel`, cache);
    await expect.element(page.screen.getByText(message)).toBeVisible();
    await expect
      .element(page.screen.getByRole("button", { name: "Annuler le service" }))
      .not.toBeInTheDocument();
  });
});

describe("printing the sheets of a service", () => {
  const day = "/staff/pedagogique/2026-10-06";

  it("shows the dining room by name and the kitchen's totals and observations, printed now", async () => {
    const { screen, router } = await renderRoute(
      day,
      withStaffView(
        sessionCache("staff", [menuService()]),
        "pedagogique",
        "2026-10-06",
        menuService(),
      ),
    );
    await screen.getByRole("link", { name: "Imprimer" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(`${day}/print`);
    const room = screen.getByRole("region", { name: "Salle · Restaurant Pédagogique" });
    const rows = room.getByRole("row");
    // The groups of columns and the columns, then the three active sample bookings by name.
    await expect.element(rows).toHaveLength(5);
    for (const [index, name] of ["Alex Durand", "Émile Roux", "Zoé Petit"].entries()) {
      await expect.element(rows.nth(index + 2).getByText(name)).toBeVisible();
    }
    await expect.element(room.getByText("Bruno Leroy")).not.toBeInTheDocument();
    await expect.element(room.getByText("6 / 30 couverts réservés")).toBeVisible();
    await expect
      .element(room.getByText(/^6 couverts · 2 élèves, 2 personnels, 2 extérieurs · 41,90\s€$/u))
      .toBeVisible();
    await expect.element(room.getByText("Nom du responsable")).toBeVisible();
    await expect.element(room.getByText("Imprimé le lundi 5 octobre à 9 h 30")).toBeVisible();
    const kitchen = screen.getByRole("region", { name: "Cuisine · Restaurant Pédagogique" });
    await expect.element(kitchen.getByText("Observations (2)")).toBeVisible();
    await expect.element(kitchen.getByText("Nom du responsable")).not.toBeInTheDocument();
    await expect.element(kitchen.getByText("Sans gluten pour les deux invités")).toBeVisible();
    await expect.element(kitchen.getByText("Allergie aux noix")).toBeVisible();
    await screen.getByRole("link", { name: "Retour au service" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(day);
  });

  it("shows one sheet alone when asked, and names the PDF after the restaurant and the day", async () => {
    const { screen, router } = await renderRoute(
      `${day}/print`,
      withStaffView(
        sessionCache("staff", [menuService()]),
        "pedagogique",
        "2026-10-06",
        menuService(),
      ),
    );
    const room = screen.getByRole("region", { name: "Salle · Restaurant Pédagogique" });
    const kitchen = screen.getByRole("region", { name: "Cuisine · Restaurant Pédagogique" });
    const choice = screen.getByRole("group", { name: "Feuilles à imprimer" });
    await expect
      .element(choice.getByRole("link", { name: "Les deux" }))
      .toHaveAttribute("aria-current", "true");
    await choice.getByRole("link", { name: "Cuisine" }).click();
    await expect.poll(() => router.state.location.search.sheet).toBe("kitchen");
    await expect.element(kitchen).toBeVisible();
    await expect.element(room).not.toBeInTheDocument();
    await choice.getByRole("link", { name: "Salle" }).click();
    await expect.element(room).toBeVisible();
    await expect.element(kitchen).not.toBeInTheDocument();

    const shown = document.title;
    window.dispatchEvent(new Event("beforeprint"));
    expect(document.title).toBe("Restaurant Pédagogique — mardi 6 octobre 2026");
    window.dispatchEvent(new Event("afterprint"));
    expect(document.title).toBe(shown);
  });

  it("prints nothing for a cancelled service", async () => {
    const cache = withStaffView(
      sessionCache("staff", [cancelled(menuService())]),
      "pedagogique",
      "2026-10-06",
      cancelled(menuService()),
    );
    const { screen } = await renderRoute(`${day}/print`, cache);
    await expect
      .element(screen.getByText("Ce service est annulé : il n'y a rien à imprimer."))
      .toBeVisible();
    await expect.element(screen.getByRole("button", { name: "Imprimer" })).not.toBeInTheDocument();
  });

  it("tells a user that it is reserved, without asking the server for the bookings", async () => {
    const { screen, queryClient } = await renderRoute(
      `${day}/print`,
      sessionCache("user", [menuService()]),
    );
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Accès réservé" }))
      .toBeVisible();
    expect(
      queryClient.getQueryState(staffServiceQuery("pedagogique", "2026-10-06").queryKey),
    ).toBeUndefined();
  });
});

describe("public page of a service", () => {
  it("links staff to the staff page of the day", async () => {
    const { screen, router } = await renderRoute(
      "/pedagogique/2026-10-06",
      withStaffView(
        sessionCache("staff", [menuService()]),
        "pedagogique",
        "2026-10-06",
        menuService(),
      ),
    );
    await screen.getByRole("link", { name: "Gérer" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/staff/pedagogique/2026-10-06");
  });

  it.each([null, "user"] as const)("shows no such link to %s", async (who) => {
    const { screen } = await renderRoute(
      "/pedagogique/2026-10-06",
      sessionCache(who, [menuService()]),
    );
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "mardi 6 octobre 2026" }))
      .toBeVisible();
    await expect.element(screen.getByRole("link", { name: "Gérer" })).not.toBeInTheDocument();
  });
});

describe("a takeaway day as staff", () => {
  const day = "/staff/aristide/2026-10-08";
  const withItems = () => {
    const service = itemsService();
    const cache = sessionCache("staff", [service]);
    cache.setQueryData(
      staffServiceQuery("aristide", "2026-10-08").queryKey,
      itemsStaffService(service),
    );
    return cache;
  };

  it("lists the items with the portions ordered, their options, and the way to add one", async () => {
    const { screen, router } = await renderRoute(day, withItems());
    const main = screen.getByRole("main");
    await expect.element(main.getByText("4 commandes en cours.")).toBeInTheDocument();
    const lasagne = main.getByRole("listitem").filter({ hasText: "Lasagnes" });
    await expect.element(lasagne.getByText("7 / 10 commandés")).toBeInTheDocument();
    await expect.element(lasagne.getByText("Garniture : 5 Frites et 2 Salade")).toBeInTheDocument();
    await expect
      .element(
        main
          .getByRole("listitem")
          .filter({ hasText: "Bowl végétarien" })
          .getByText("6 / 6 commandés"),
      )
      .toBeInTheDocument();
    await expect.element(main.getByRole("button", { name: "Monter Lasagnes" })).toBeDisabled();
    await expect.element(main.getByRole("button", { name: "Descendre Cookie" })).toBeDisabled();
    await expect.element(main.getByRole("button", { name: "Descendre Lasagnes" })).toBeEnabled();
    await expect
      .element(main.getByRole("link", { name: "Ajouter une réservation" }))
      .not.toBeInTheDocument();
    await main.getByRole("link", { name: "Ajouter un plat" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(`${day}/items/new`);
    await expect.element(screen.getByRole("textbox", { name: "Nom du plat" })).toHaveValue("");
  });

  it("changes an item from its row, the stock bounded by the portions ordered and no removal once ordered", async () => {
    const { screen, router } = await renderRoute(day, withItems());
    await screen.getByRole("link", { name: "Modifier Lasagnes" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(`${day}/items/item-Lasagnes`);
    await expect
      .element(screen.getByRole("textbox", { name: "Nom du plat" }))
      .toHaveValue("Lasagnes");
    await expect.element(screen.getByText("7 portions déjà commandées.")).toBeInTheDocument();
    await expect
      .element(screen.getByRole("textbox", { name: "Nom de l'option" }))
      .toHaveValue("Garniture");
    await expect
      .element(screen.getByRole("button", { name: "Retirer ce plat" }))
      .not.toBeInTheDocument();
  });

  it("offers to remove an item nobody ordered", async () => {
    const { screen } = await renderRoute(`${day}/items/item-Cookie`, withItems());
    await expect
      .element(screen.getByRole("button", { name: "Retirer ce plat" }))
      .toBeInTheDocument();
  });
});

describe("what a day page says at its top and keeps at its bottom", () => {
  const takeaway = () => {
    const service = itemsService();
    const cache = sessionCache("staff", [service]);
    cache.setQueryData(
      staffServiceQuery("aristide", "2026-10-08").queryKey,
      itemsStaffService(service),
    );
    return cache;
  };

  it("says under the title until when online booking stays open", async () => {
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", staffWithServices());
    await expect
      .element(
        screen
          .getByRole("main")
          .getByText("Réservations en ligne ouvertes jusqu'au mardi 6 octobre à 10 h 00"),
      )
      .toBeVisible();
  });

  it("says since when it is closed, once the cutoff is past", async () => {
    vi.setSystemTime(Date.parse("2026-10-06T09:00:00.000Z"));
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-06", staffWithServices());
    await expect
      .element(
        screen
          .getByRole("main")
          .getByText("Réservations en ligne fermées depuis le mardi 6 octobre à 10 h 00"),
      )
      .toBeVisible();
  });

  it("speaks of orders on a takeaway day", async () => {
    const { screen } = await renderRoute("/staff/aristide/2026-10-08", takeaway());
    await expect
      .element(
        screen
          .getByRole("main")
          .getByText("Commandes en ligne ouvertes jusqu'au jeudi 8 octobre à 10 h 00"),
      )
      .toBeVisible();
  });

  it.each([
    ["a past day", menuService(3, "2026-10-02")],
    ["a cancelled day", cancelled(menuService())],
  ])("says nothing of it on %s", async (_, service) => {
    const cache = withStaffView(
      sessionCache("staff", [service]),
      "pedagogique",
      service.date,
      service,
    );
    const { screen } = await renderRoute(`/staff/pedagogique/${service.date}`, cache);
    const main = screen.getByRole("main");
    await expect.element(main.getByRole("heading", { level: 1 })).toBeVisible();
    await expect.element(main.getByText(/ en ligne (ouvertes|fermées)/u)).not.toBeInTheDocument();
  });

  it("says nothing of it on a draft", async () => {
    const draft = menuDraft();
    const cache = withDrafts(sessionCache("staff"), [listed(draft)]);
    cache.setQueryData(staffServiceQuery("pedagogique", "2026-10-08").queryKey, draft);
    const { screen } = await renderRoute("/staff/pedagogique/2026-10-08", cache);
    const main = screen.getByRole("main");
    await expect
      .element(main.getByRole("region", { name: "Brouillon : invisible pour les usagers" }))
      .toBeVisible();
    await expect.element(main.getByText(/ en ligne (ouvertes|fermées)/u)).not.toBeInTheDocument();
  });

  it.each([
    [
      "a menu day",
      "/staff/pedagogique/2026-10-06",
      staffWithServices,
      "Annuler ce service prévient les personnes inscrites.",
    ],
    [
      "a takeaway day",
      "/staff/aristide/2026-10-08",
      takeaway,
      "Annuler ce jour prévient les personnes qui ont commandé.",
    ],
  ])(
    "puts « Annuler le service » apart at the bottom of %s, after the followers",
    async (_, url, cache, warning) => {
      const { screen } = await renderRoute(url, cache());
      const main = screen.getByRole("main");
      const details = main.getByRole("region", { name: "Le service" });
      const cancel = main.getByRole("link", { name: "Annuler le service" });
      await expect.element(main.getByText(warning)).toBeVisible();
      await expect
        .element(details.getByRole("link", { name: "Annuler le service" }))
        .not.toBeInTheDocument();
      expect(
        details.element().compareDocumentPosition(cancel.element()) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    },
  );

  it.each([
    ["Réservations", "/staff/pedagogique/2026-10-06", staffWithServices, "Ajouter une réservation"],
    ["Commandes", "/staff/aristide/2026-10-08", takeaway, "Ajouter une commande"],
  ])(
    "offers to add and print on the title line of « %s », above the list, once",
    async (title, url, cache, add) => {
      const { screen, router } = await renderRoute(url, cache());
      const main = screen.getByRole("main");
      const list = main.getByRole("region", { name: title });
      await expect.element(main.getByRole("link", { name: add })).toHaveLength(1);
      await expect.element(main.getByRole("link", { name: "Imprimer" })).toHaveLength(1);
      const first = list.getByRole("listitem").first();
      for (const name of [add, "Imprimer"]) {
        expect(
          list.getByRole("link", { name }).element().compareDocumentPosition(first.element()) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      }
      await list.getByRole("link", { name: add }).click();
      await expect.poll(() => router.state.location.pathname).toBe(`${url}/add`);
    },
  );
});
