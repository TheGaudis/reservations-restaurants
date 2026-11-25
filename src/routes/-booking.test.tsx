import type { QueryClient } from "@tanstack/react-query";
import { ConvexReactClient } from "convex/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { myBookingsQuery, type MyBooking } from "@/features/booking/bookings-query";
import type { Service } from "@/features/services/services-query";
import { meQuery, type Role } from "@/features/session/me";
import { myBooking } from "@/test/bookings";
import { TEST_NOW, TODAY } from "@/test/clock";
import { renderRoute } from "@/test/render";
import { aristideService, menuService } from "@/test/services";
import { fillCalendar, sessionCache } from "@/test/session";

// The loaders read « today » and « now » from the clock.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

const cancelled = (service: Service): Service => ({ ...service, status: "cancelled" });

/** A cache for the pages of `service`: who is signed in, the service on its day, and the account's bookings. */
function cacheFor(who: Role | null, service: Service, bookings: MyBooking[] = []): QueryClient {
  const cache = sessionCache(who, [service], bookings);
  fillCalendar(cache, service.restaurant, [service], { selected: service.date });
  return cache;
}

function withoutName(cache: QueryClient): QueryClient {
  cache.setQueryData(meQuery.queryKey, (me) => (me ? { ...me, name: "", className: null } : me));
  return cache;
}

describe("booking page", () => {
  const menu = menuService(22); // Tuesday 6 October 2026: 8 seats left of 30
  const url = "/pedagogique/2026-10-06/book";

  it("asks a visitor to sign in, and the sign-in page knows where to come back", async () => {
    const { screen, router } = await renderRoute(url, cacheFor(null, menu));
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Connexion requise" }))
      .toBeVisible();
    await screen.getByRole("main").getByRole("link", { name: "Se connecter" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
    expect(router.state.location.search).toEqual({ redirect: url });
  });

  it("offers the form of a new booking, in the name of the account", async () => {
    const { screen, router } = await renderRoute(url, cacheFor("user", menu));
    await expect.element(screen.getByRole("heading", { level: 1, name: "Réserver" })).toBeVisible();
    await expect
      .element(screen.getByText("Restaurant Pédagogique · mardi 6 octobre 2026"))
      .toBeVisible();
    const identity = screen.getByRole("region", { name: "Réservation au nom de" });
    await expect.element(identity.getByText("Camille Martin")).toBeVisible();
    await expect.element(identity.getByText("2 MHR")).toBeVisible();
    await expect.element(identity.getByText("user@example.test")).toBeVisible();
    await expect
      .element(screen.getByRole("group", { name: "Nombre de personnes (8 au maximum)" }))
      .toBeVisible();
    await expect.element(screen.getByRole("textbox", { name: "Élèves · 4,95 €" })).toHaveValue("");
    await expect.element(screen.getByText("0 couvert · Total : 0,00 €")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Confirmer la réservation" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Annuler ma réservation" }))
      .not.toBeInTheDocument();

    await identity.getByRole("link", { name: "Modifier mon profil" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/me");
  });

  it("follows the seats left while the form is open", async () => {
    const cache = cacheFor("user", menu);
    const { screen } = await renderRoute(url, cache);
    await expect
      .element(screen.getByRole("group", { name: "Nombre de personnes (8 au maximum)" }))
      .toBeVisible();
    fillCalendar(cache, "pedagogique", [menuService(28)], { selected: "2026-10-06" });
    await expect
      .element(screen.getByRole("group", { name: "Nombre de personnes (2 au maximum)" }))
      .toBeVisible();
    fillCalendar(cache, "pedagogique", [menuService(30)], { selected: "2026-10-06" });
    await expect.element(screen.getByText("Ce service est complet.")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Confirmer la réservation" }))
      .not.toBeInTheDocument();
  });

  it("edits the booking the account already has, and offers to cancel it", async () => {
    const booking = myBooking(menu, { observation: "Table ronde" });
    const { screen, router } = await renderRoute(url, cacheFor("user", menu, [booking]));
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Ma réservation" }))
      .toBeVisible();
    // Its own 3 seats come on top of the 8 left.
    await expect
      .element(screen.getByRole("group", { name: "Nombre de personnes (11 au maximum)" }))
      .toBeVisible();
    await expect.element(screen.getByRole("textbox", { name: "Élèves · 4,95 €" })).toHaveValue("2");
    await expect
      .element(screen.getByRole("textbox", { name: "Personnels · 6,10 €" }))
      .toHaveValue("1");
    await expect
      .element(screen.getByRole("textbox", { name: "Observation (optionnel)" }))
      .toHaveValue("Table ronde");
    await expect.element(screen.getByText("3 couverts · Total : 16,00 €")).toBeVisible();
    await expect.element(screen.getByRole("button", { name: "Enregistrer" })).toBeVisible();

    // Two clicks to cancel: the first one only arms the button.
    await screen.getByRole("button", { name: "Annuler ma réservation" }).click();
    await expect
      .element(screen.getByRole("button", { name: "Confirmer l'annulation de ma réservation" }))
      .toBeVisible();

    await screen.getByRole("link", { name: "Revenir au service" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06");
  });

  it("leaves for the service page after a cancellation, without turning into an empty form", async () => {
    const booking = myBooking(menu);
    const cache = cacheFor("user", menu, [booking]);
    let answer = (): void => undefined;
    const cancel = vi.spyOn(ConvexReactClient.prototype, "mutation").mockImplementation(() => {
      // As the live query does: the booking is gone before the mutation answers.
      cache.setQueryData(myBookingsQuery.queryKey, [{ ...booking, status: "cancelled" }]);
      return new Promise((resolve) => {
        answer = () => {
          resolve(null);
        };
      });
    });
    const { screen, router } = await renderRoute(url, cache);
    await screen.getByRole("button", { name: "Annuler ma réservation" }).click();
    await screen.getByRole("button", { name: "Confirmer l'annulation de ma réservation" }).click();
    await expect.poll(() => cancel.mock.calls).toHaveLength(1);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Ma réservation" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Confirmer la réservation" }))
      .not.toBeInTheDocument();
    answer();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06");
    await expect.element(screen.getByText("Réservation annulée.")).toBeVisible();
  });

  it("edits a booking on a service that is now full", async () => {
    const full = menuService(30);
    const { screen } = await renderRoute(url, cacheFor("user", full, [myBooking(full)]));
    await expect
      .element(screen.getByRole("group", { name: "Nombre de personnes (3 au maximum)" }))
      .toBeVisible();
  });

  it("sends an account without a name to its profile instead of the form", async () => {
    const { screen, router } = await renderRoute(url, withoutName(cacheFor("user", menu)));
    await expect
      .element(
        screen.getByText(
          "Indiquez d'abord vos nom et prénom dans votre compte : ils figureront sur la réservation.",
        ),
      )
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Confirmer la réservation" }))
      .not.toBeInTheDocument();
    await screen.getByRole("link", { name: "Compléter mon profil" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/me");
  });

  const closed = { ...menuService(22, TODAY), closesAt: TEST_NOW };

  // Every state and who it stops: the tables of `booking-state.test.ts`.
  it("has no form for a cancelled service, and leads back to it", async () => {
    const service = cancelled(menu);
    const { screen, router } = await renderRoute(
      `/${service.restaurant}/${service.date}/book`,
      cacheFor("user", service),
    );
    await expect.element(screen.getByText("Ce service est annulé.")).toBeVisible();
    await expect.element(screen.getByRole("textbox")).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: /Confirmer|Enregistrer/u }))
      .not.toBeInTheDocument();
    await screen.getByRole("link", { name: "Revenir au service" }).click();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`/${service.restaurant}/${service.date}`);
  });

  it("has no form on a day without service", async () => {
    const cache = cacheFor("user", menu);
    fillCalendar(cache, "pedagogique", [], { selected: "2026-10-07" });
    const { screen } = await renderRoute("/pedagogique/2026-10-07/book", cache);
    await expect.element(screen.getByText("Le restaurant n'ouvre pas ce jour-là.")).toBeVisible();
  });

  it("shows the booking that can no longer change after the closing time", async () => {
    const { screen } = await renderRoute(
      `/pedagogique/${TODAY}/book`,
      cacheFor("user", closed, [myBooking(closed, { observation: "Table ronde" })]),
    );
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Ma réservation" }))
      .toBeVisible();
    await expect
      .element(screen.getByText(/^Les réservations en ligne sont closes pour ce jour\./u))
      .toBeVisible();
    const details = screen.getByRole("region", { name: "Votre réservation" });
    await expect.element(details.getByText("Élèves")).toBeVisible();
    await expect.element(details.getByText("Personnels")).toBeVisible();
    await expect.element(details.getByText("Extérieurs")).not.toBeInTheDocument();
    await expect.element(details.getByText("Table ronde")).toBeVisible();
    await expect.element(details.getByText("16,00 €")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Annuler ma réservation" }))
      .not.toBeInTheDocument();
  });

  it("lets staff book after the closing time", async () => {
    const { screen } = await renderRoute(`/pedagogique/${TODAY}/book`, cacheFor("staff", closed));
    await expect
      .element(screen.getByRole("button", { name: "Confirmer la réservation" }))
      .toBeVisible();
  });
});

describe("service page of an account that booked", () => {
  const menu = menuService(22);

  it("shows the booking and leads to its page instead of « Réserver »", async () => {
    const cache = cacheFor("user", menu, [myBooking(menu)]);
    const { screen, router } = await renderRoute("/pedagogique/2026-10-06", cache);
    const card = screen.getByRole("article");
    await expect.element(card.getByText("Votre réservation")).toBeVisible();
    await expect.element(card.getByText("3 couverts — 16,00 €")).toBeVisible();
    await expect.element(card.getByRole("link", { name: "Réserver" })).not.toBeInTheDocument();
    await card.getByRole("link", { name: "Modifier ma réservation" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06/book");
  });

  it("ignores a cancelled booking", async () => {
    const cache = cacheFor("user", menu, [myBooking(menu, { status: "cancelled" })]);
    const { screen } = await renderRoute("/pedagogique/2026-10-06", cache);
    await expect.element(screen.getByRole("link", { name: "Réserver" })).toBeVisible();
    await expect.element(screen.getByText("Votre réservation")).not.toBeInTheDocument();
  });

  it("shows the booking without a way to change it after the closing time", async () => {
    const closed = { ...menuService(22, TODAY), closesAt: TEST_NOW };
    const cache = cacheFor("user", closed, [myBooking(closed)]);
    const { screen } = await renderRoute(`/pedagogique/${TODAY}`, cache);
    await expect.element(screen.getByText("3 couverts — 16,00 €")).toBeVisible();
    await expect
      .element(screen.getByText("Les réservations en ligne sont closes pour ce jour."))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Modifier ma réservation" }))
      .not.toBeInTheDocument();
  });
});

describe("bookings of the account page", () => {
  const soon = menuService(22, "2026-10-06");
  const today = { ...menuService(3, TODAY), closesAt: TEST_NOW };
  const last = menuService(3, "2026-09-29");
  const called = cancelled(menuService(3, "2026-10-09"));

  it("says so when the account has no booking to come", async () => {
    const { screen, router } = await renderRoute("/me", sessionCache("user"));
    const section = screen.getByRole("region", { name: "Mes réservations" });
    await expect
      .element(section.getByText("Vous n'avez aucune réservation à venir."))
      .toBeVisible();
    await section.getByRole("link", { name: "Voir les prochains services" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/");
  });

  it("lists the bookings to come, then the past and cancelled ones", async () => {
    const bookings = [
      myBooking(called),
      myBooking(soon),
      myBooking(today, { guests: { students: 1, staff: 0, externals: 0 } }),
      myBooking(last),
      myBooking(menuService(3, "2026-10-08"), { status: "cancelled" }),
    ];
    const cache = sessionCache("user", [], bookings);
    fillCalendar(cache, "pedagogique", [soon], { selected: soon.date });
    const { screen, router } = await renderRoute("/me", cache);
    const section = screen.getByRole("region", { name: "Mes réservations" });
    const lists = section.getByRole("list");
    await expect.element(lists).toHaveLength(2);

    const upcoming = lists.nth(0).getByRole("listitem");
    await expect.element(upcoming).toHaveLength(2);
    await expect.element(upcoming.nth(0).getByText("lundi 5 octobre 2026")).toBeVisible();
    await expect.element(upcoming.nth(0).getByText("1 couvert — 4,95 €")).toBeVisible();
    await expect.element(upcoming.nth(0).getByText("Confirmée")).toBeVisible();
    // Past its closing time: it can no longer change.
    await expect
      .element(upcoming.nth(0).getByRole("link", { name: /Modifier/u }))
      .not.toBeInTheDocument();
    await expect.element(upcoming.nth(1).getByText("Restaurant Pédagogique")).toBeVisible();
    await expect.element(upcoming.nth(1).getByText("mardi 6 octobre 2026")).toBeVisible();
    await expect.element(upcoming.nth(1).getByText("3 couverts — 16,00 €")).toBeVisible();

    await expect
      .element(section.getByRole("heading", { name: "Passées et annulées" }))
      .toBeVisible();
    const others = lists.nth(1).getByRole("listitem");
    await expect.element(others).toHaveLength(3);
    await expect.element(others.nth(0).getByText("vendredi 9 octobre 2026")).toBeVisible();
    await expect.element(others.nth(0).getByText("Service annulé")).toBeVisible();
    await expect.element(others.nth(1).getByText("jeudi 8 octobre 2026")).toBeVisible();
    await expect.element(others.nth(1).getByText("Annulée")).toBeVisible();
    await expect.element(others.nth(2).getByText("mardi 29 septembre 2026")).toBeVisible();
    await expect.element(others.nth(2).getByText("3 couverts — 16,00 €")).toBeVisible();
    await expect.element(others.nth(2).getByText("Confirmée")).toBeVisible();
    await expect
      .element(lists.nth(1).getByRole("link", { name: /Modifier/u }))
      .not.toBeInTheDocument();

    await upcoming
      .nth(1)
      .getByRole("link", {
        name: "Modifier la réservation du mardi 6 octobre 2026, Restaurant Pédagogique",
      })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06/book");
  });
});

describe("home page of an account, and its filter", () => {
  const menu = menuService(22);
  const aristide = aristideService();

  it("leads to the booking of a service the account booked, instead of « Réserver »", async () => {
    const cache = sessionCache("user", [menu, aristide], [myBooking(menu)]);
    fillCalendar(cache, "pedagogique", [menu], { selected: menu.date });
    const { screen, router } = await renderRoute("/", cache);
    const cards = screen.getByRole("article");
    await expect.element(cards.nth(1).getByRole("link", { name: /^Réserver/u })).toBeVisible();
    await expect
      .element(cards.nth(1).getByRole("link", { name: /^Voir ma réservation/u }))
      .not.toBeInTheDocument();
    await expect
      .element(cards.nth(0).getByRole("link", { name: /^Réserver/u }))
      .not.toBeInTheDocument();
    await cards
      .nth(0)
      .getByRole("link", {
        name: "Voir ma réservation du mardi 6 octobre 2026, Restaurant Pédagogique",
      })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06");
  });

  it("lists the bookings to come above the services, the soonest first", async () => {
    const today = { ...menuService(3, TODAY), closesAt: TEST_NOW };
    const bookings = [
      myBooking(aristide, { guests: { students: 1, staff: 0, externals: 0 } }),
      myBooking(menu),
      myBooking(today),
      myBooking(menuService(3, "2026-09-29")),
      myBooking(menuService(3, "2026-10-08"), { status: "cancelled" }),
      myBooking({ ...menuService(3, "2026-10-09"), status: "cancelled" }),
    ];
    const cache = sessionCache("user", [today, menu, aristide], bookings);
    fillCalendar(cache, "aristide", [aristide], { selected: aristide.date });
    const { screen, router } = await renderRoute("/", cache);
    const section = screen.getByRole("region", { name: "Vos réservations" });
    const rows = section.getByRole("listitem");
    await expect.element(rows).toHaveLength(3);

    await expect.element(rows.nth(0).getByText("lundi 5 octobre 2026")).toBeVisible();
    // Past its closing time.
    await expect
      .element(rows.nth(0).getByText("Ne peut plus être modifiée en ligne"))
      .toBeVisible();

    await expect.element(rows.nth(1).getByText("mardi 6 octobre 2026")).toBeVisible();
    await expect.element(rows.nth(1).getByText("Restaurant Pédagogique")).toBeVisible();
    await expect
      .element(rows.nth(1).getByText(/^3 places · 16,00\s€ à régler sur place$/u))
      .toBeVisible();
    await expect
      .element(rows.nth(1).getByText(/^Modifiable jusqu'au mardi 6 octobre à 10\sh\s00$/u))
      .toBeVisible();

    await expect
      .element(rows.nth(2).getByText(/^1 place · 4,95\s€ à régler sur place$/u))
      .toBeVisible();
    await rows
      .nth(2)
      .getByRole("link", { name: /mercredi 7 octobre 2026/u })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/aristide/2026-10-07");
  });

  it("tells staff that a booking past its closing time can still change", async () => {
    const today = { ...menuService(3, TODAY), closesAt: TEST_NOW };
    const cache = sessionCache("staff", [today], [myBooking(today)]);
    const { screen } = await renderRoute("/", cache);
    const section = screen.getByRole("region", { name: "Vos réservations" });
    await expect.element(section.getByText("Encore modifiable")).toBeVisible();
  });

  it.each([
    ["a visitor", null],
    ["an account with nothing to come", "user"],
  ] as const)("shows no bookings to %s", async (_, who) => {
    const { screen } = await renderRoute("/", sessionCache(who, [menu, aristide]));
    await expect.element(screen.getByRole("article")).toHaveLength(2);
    await expect
      .element(screen.getByRole("heading", { name: "Vos réservations" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("link", { name: /^Voir ma réservation/u }))
      .not.toBeInTheDocument();
  });

  it("filters the services by restaurant, in the URL", async () => {
    const { screen, router } = await renderRoute("/", sessionCache(null, [menu, aristide]));
    const filter = screen.getByRole("group", { name: "Restaurant affiché" });
    await expect
      .element(filter.getByRole("button", { name: "Tous" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect.element(screen.getByRole("article")).toHaveLength(2);

    await filter.getByRole("button", { name: "Aristide" }).click();
    await expect.poll(() => router.state.location.searchStr).toBe("?restaurant=aristide");
    await expect.element(screen.getByRole("article")).toHaveLength(1);
    await expect.element(screen.getByRole("article").getByText("Aristide")).toBeVisible();

    await filter.getByRole("button", { name: "Tous" }).click();
    await expect.poll(() => router.state.location.searchStr).toBe("");
    await expect.element(screen.getByRole("article")).toHaveLength(2);
  });

  it("reads the filter from the URL, and shows every service for an unknown restaurant", async () => {
    const cache = sessionCache(null, [menu]);
    const one = await renderRoute("/?restaurant=aristide", cache);
    await expect
      .element(
        one.screen.getByText("Aucun service n'est ouvert pour le moment dans ce restaurant."),
      )
      .toBeVisible();
    await one.screen.unmount();

    const fallback = await renderRoute("/?restaurant=nowhere", cache);
    await expect.element(fallback.screen.getByRole("article")).toHaveLength(1);
    await expect
      .element(fallback.screen.getByRole("button", { name: "Tous" }))
      .toHaveAttribute("aria-pressed", "true");
  });
});

describe("sign-in page", () => {
  it.each([
    ["/sign-in?redirect=%2Fpedagogique%2F2026-10-06%2Fbook", "/pedagogique/2026-10-06/book"],
    ["/sign-in", "/"],
    ["/sign-in?redirect=%2F%2Fevil.example", "/"],
  ])("%s sends a signed-in account to %s", async (url, expected) => {
    const menu = menuService(22);
    const cache = sessionCache("user", [menu]);
    fillCalendar(cache, "pedagogique", [menu], { selected: menu.date });
    const { router } = await renderRoute(url, cache);
    await expect.poll(() => router.state.location.pathname).toBe(expected);
  });
});
