import type { QueryClient } from "@tanstack/react-query";
import { ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";

import { addDays } from "@/domain/dates";
import { myBookingsQuery, type MyBooking } from "@/features/booking/bookings-query";
import type { Service } from "@/features/services/services-query";
import type { Role } from "@/features/session/me";
import { myBooking, myOrder } from "@/test/bookings";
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

/** A cache for the page of `service`: who is signed in, the service on its day, and the account's bookings. */
function cacheFor(who: Role | null, service: Service, bookings: MyBooking[] = []): QueryClient {
  return sessionCache(who, [service], bookings);
}

/**
 * Replaces the mutations of the Convex client: each call is recorded by function name, and `answer` runs before
 * it resolves, as the live queries update before a mutation answers.
 */
function mockMutations(answer: (name: string) => void = () => undefined) {
  const calls: Array<[string, unknown]> = [];
  vi.spyOn(ConvexReactClient.prototype, "mutation").mockImplementation((...call) => {
    const name = getFunctionName(call[0]);
    calls.push([name, call[1]]);
    answer(name);
    return Promise.resolve(null);
  });
  return calls;
}

const serviceUrl = "/pedagogique/2026-10-06";

describe("booking on the service page", () => {
  const menu = menuService(22); // Tuesday 6 October 2026: 8 seats left of 30

  it("asks a visitor to sign in, and the sign-in page knows where to come back", async () => {
    const { screen, router } = await renderRoute(serviceUrl, cacheFor(null, menu));
    await expect
      .element(screen.getByText("Déjà réservé ? Connectez-vous pour voir votre réservation."))
      .toBeVisible();
    await screen.getByRole("link", { name: "Se connecter pour réserver" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
    expect(router.state.location.search).toEqual({ redirect: serviceUrl });
  });

  it("books one seat at the account's tier in one tap, then shows the booking as its ticket", async () => {
    const cache = patchMe(cacheFor("user", menu), { tier: "staff" });
    const calls = mockMutations((name) => {
      if (name !== "bookings:book") return;
      const guests = { students: 0, staff: 1, externals: 0 };
      cache.setQueryData(myBookingsQuery.queryKey, [myBooking(menu, { guests })]);
    });
    const { screen } = await renderRoute(serviceUrl, cache);
    await screen.getByRole("button", { name: /^Réserver 1 place · 6,10\s€$/u }).click();
    await expect.poll(() => calls).toHaveLength(1);
    expect(calls[0]).toEqual([
      "bookings:book",
      {
        session: null,
        serviceId: menu.id,
        guests: { students: 0, staff: 1, externals: 0 },
        observation: "",
      },
    ]);
    await expect.element(screen.getByText("Réservation enregistrée.")).toBeVisible();
    // The ticket is the confirmation: unfolded, with the focus.
    const view = screen.getByRole("region", { name: "Votre réservation" });
    await expect.element(view).toHaveFocus();
    await expect.element(view.getByText("Personnels")).toBeVisible();
    await expect.element(view.getByText("Élèves")).not.toBeInTheDocument();
    await expect.element(view.getByText("À régler sur place")).toBeVisible();
    await expect.element(view.getByText(/^6,10\s€$/u)).toBeVisible();
    // The card says what is served: no price nor seats left, which the ticket says.
    await expect
      .element(screen.getByRole("list", { name: "Prix d'une place" }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByText("Élève", { exact: true })).not.toBeInTheDocument();
    await expect.element(screen.getByText(/^\d+ places? restantes?$/u)).not.toBeInTheDocument();
  });

  it("adds guests and a remark on demand, and the button follows", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute(serviceUrl, cacheFor("user", menu));
    await expect
      .element(screen.getByRole("textbox", { name: /^Extérieurs/u }))
      .not.toBeInTheDocument();
    await screen.getByRole("button", { name: "Ajouter des invités ou une remarque" }).click();
    await expect
      .element(screen.getByRole("group", { name: "Invités, en plus de vous (7 au maximum)" }))
      .toBeVisible();
    await expect.element(screen.getByText(/^1 couvert · Total : 4,95\s€$/u)).toBeVisible();
    await screen.getByRole("button", { name: "Augmenter : Extérieurs" }).click();
    await screen.getByRole("button", { name: "Augmenter : Extérieurs" }).click();
    await screen.getByRole("textbox", { name: "Remarque (facultatif)" }).fill("Table ronde");
    await expect.element(screen.getByText(/^3 couverts · Total : 24,75\s€$/u)).toBeVisible();
    await screen.getByRole("button", { name: /^Réserver 3 places · 24,75\s€$/u }).click();
    await expect.poll(() => calls).toHaveLength(1);
    expect(calls[0]?.[1]).toEqual({
      serviceId: menu.id,
      guests: { students: 1, staff: 0, externals: 2 },
      observation: "Table ronde",
      session: null,
    });
  });

  it("refuses more guests than the seats left, and follows them live", async () => {
    const cache = cacheFor("user", menu);
    const { screen } = await renderRoute(serviceUrl, cache);
    await screen.getByRole("button", { name: "Ajouter des invités ou une remarque" }).click();
    await screen.getByRole("textbox", { name: /^Extérieurs/u }).fill("3");
    fillService(cache, "pedagogique", "2026-10-06", menuService(28));
    await expect
      .element(screen.getByRole("group", { name: "Invités, en plus de vous (1 au maximum)" }))
      .toBeVisible();
    await screen.getByRole("button", { name: /^Réserver 4 places/u }).click();
    await expect
      .element(screen.getByText("2 couverts au maximum (places restantes ce jour-là).").first())
      .toBeVisible();
  });

  it("asks an account without a name or a tier for them first, and saves them to the profile", async () => {
    const cache = patchMe(cacheFor("user", menu), { name: "", tier: null });
    const calls = mockMutations((name) => {
      if (name === "users:updateProfile") patchMe(cache, { name: "Léa Schmitt", tier: "student" });
    });
    const { screen } = await renderRoute(serviceUrl, cache);
    await expect
      .element(screen.getByText("Avant votre première réservation, complétez votre profil."))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /^Réserver/u }))
      .not.toBeInTheDocument();
    await screen.getByRole("button", { name: "Continuer" }).click();
    await expect.element(screen.getByText("Indiquez vos nom et prénom.")).toBeVisible();
    await expect
      .element(screen.getByText("Indiquez si vous êtes élève ou personnel."))
      .toBeVisible();
    expect(calls).toHaveLength(0);

    await screen.getByRole("textbox", { name: "Nom et prénom" }).fill("Léa Schmitt");
    await screen.getByRole("radio", { name: "Élève" }).click();
    await screen.getByRole("button", { name: "Continuer" }).click();
    await expect.poll(() => calls).toHaveLength(1);
    expect(calls[0]).toEqual([
      "users:updateProfile",
      { name: "Léa Schmitt", className: "2 MHR", tier: "student" },
    ]);
    await expect
      .element(screen.getByRole("button", { name: /^Réserver 1 place · 4,95\s€$/u }))
      .toBeVisible();
  });

  it("asks only for the tier when the profile has a name", async () => {
    const cache = patchMe(cacheFor("user", menu), { tier: null });
    const { screen } = await renderRoute(serviceUrl, cache);
    await expect.element(screen.getByRole("radiogroup", { name: "Vous êtes" })).toBeVisible();
    await expect
      .element(screen.getByRole("textbox", { name: "Nom et prénom" }))
      .not.toBeInTheDocument();
  });

  it("shows the booking as a ticket of one line, which unfolds, changes in it and cancels from its foot", async () => {
    const booking = myBooking(menu, { observation: "Table ronde" });
    const cache = cacheFor("user", menu, [booking]);
    const calls = mockMutations((name) => {
      if (name === "bookings:cancel") {
        cache.setQueryData(myBookingsQuery.queryKey, [{ ...booking, status: "cancelled" }]);
      }
    });
    const { screen, router } = await renderRoute(serviceUrl, cache);
    const line = screen.getByRole("button", {
      name: /^Votre réservation Confirmée 3 places · 16,00\s€ sur place$/u,
    });
    await expect.element(line).toHaveAttribute("aria-expanded", "false");
    const view = screen.getByRole("region", { name: "Votre réservation" });
    await expect.element(view.getByText("Table ronde")).not.toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /^Réserver/u }))
      .not.toBeInTheDocument();
    await line.click();
    await expect.poll(() => router.state.location.search).toEqual({ ticket: "open" });
    await expect.element(view.getByText("Élèves")).toBeVisible();
    await expect.element(view.getByText("Personnels")).toBeVisible();
    await expect.element(view.getByText("Extérieurs")).not.toBeInTheDocument();
    await expect.element(view.getByText("Table ronde")).toBeVisible();
    await expect.element(view.getByText(/^16,00\s€$/u)).toBeVisible();
    await expect
      .element(view.getByText(/^Modifiable jusqu'au mardi 6 octobre à 10\sh\s00$/u))
      .toBeVisible();

    // The form takes the place of the lines, at its own address; « Ne rien changer » brings the booking back, with
    // the focus, and sends nothing.
    await view.getByRole("link", { name: "Modifier ma réservation" }).click();
    await expect.poll(() => router.state.location.search).toEqual({ change: true });
    await expect.element(view.getByText("Table ronde", { exact: true })).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Annuler ma réservation" }))
      .not.toBeInTheDocument();
    await screen.getByRole("button", { name: "Augmenter : Extérieurs" }).click();
    await screen.getByRole("link", { name: "Ne rien changer" }).click();
    await expect
      .element(screen.getByRole("button", { name: "Enregistrer" }))
      .not.toBeInTheDocument();
    await expect.element(view.getByText("Table ronde")).toBeVisible();
    await expect.element(view).toHaveFocus();
    expect(calls).toEqual([]);

    await view.getByRole("link", { name: "Modifier ma réservation" }).click();
    // Its own 3 seats come on top of the 8 left.
    await expect
      .element(screen.getByRole("group", { name: "Nombre de personnes (11 au maximum)" }))
      .toBeVisible();
    await expect.element(screen.getByRole("textbox", { name: "Élèves · 4,95 €" })).toHaveValue("2");
    await expect
      .element(screen.getByRole("textbox", { name: "Personnels · 6,10 €" }))
      .toHaveValue("1");
    await expect
      .element(screen.getByRole("textbox", { name: "Remarque (facultatif)" }))
      .toHaveValue("Table ronde");
    await screen.getByRole("button", { name: "Augmenter : Extérieurs" }).click();
    await screen.getByRole("button", { name: "Enregistrer" }).click();
    await expect.poll(() => calls).toHaveLength(1);
    expect(calls[0]).toEqual([
      "bookings:update",
      {
        session: null,
        serviceId: menu.id,
        guests: { students: 2, staff: 1, externals: 1 },
        observation: "Table ronde",
      },
    ]);
    await expect.element(screen.getByText("Réservation modifiée.")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Enregistrer" }))
      .not.toBeInTheDocument();
    await expect.poll(() => router.state.location.search).toEqual({});
    await expect.element(view).toHaveFocus();

    // Two clicks to cancel: the first one only arms the button.
    await screen.getByRole("button", { name: "Annuler ma réservation" }).click();
    await screen.getByRole("button", { name: "Oui, annuler ma réservation" }).click();
    await expect.poll(() => calls).toHaveLength(2);
    expect(calls[1]).toEqual(["bookings:cancel", { serviceId: menu.id, session: null }]);
    await expect
      .element(view.getByText(/^Votre réservation est annulée\. Vous pouvez réserver de nouveau/u))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /^Votre réservation Annulée 3 places$/u }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /^Réserver 1 place · 4,95\s€$/u }))
      .toBeVisible();
  });

  it("shows and edits a booking that holds no seat at the account's tier as it is stored", async () => {
    const guests = { students: 0, staff: 0, externals: 2 };
    const { screen } = await renderRoute(
      `${serviceUrl}?ticket=open`,
      cacheFor("user", menu, [myBooking(menu, { guests })]),
    );
    const view = screen.getByRole("region", { name: "Votre réservation" });
    await expect.element(view.getByText("Extérieurs")).toBeVisible();
    await expect.element(view.getByText("Élèves")).not.toBeInTheDocument();
    await expect.element(view.getByText(/^19,80\s€$/u)).toBeVisible();
    await screen.getByRole("link", { name: "Modifier ma réservation" }).click();
    await expect.element(screen.getByRole("textbox", { name: "Élèves · 4,95 €" })).toHaveValue("");
    await expect
      .element(screen.getByRole("textbox", { name: "Extérieurs · 9,90 €" }))
      .toHaveValue("2");
    await expect.element(screen.getByText(/^2 couverts · Total : 19,80\s€$/u)).toBeVisible();
  });

  const closed = { ...menuService(22, TODAY), closesAt: TEST_NOW };

  it("opens the ticket of a booking past the closing time on whom to tell, without a way to change it", async () => {
    const { screen } = await renderRoute(
      `/pedagogique/${TODAY}`,
      cacheFor("user", closed, [myBooking(closed)]),
    );
    await expect
      .element(
        screen
          .getByRole("region", { name: "Votre réservation" })
          .getByText(
            /^Les réservations en ligne sont closes depuis le lundi 5 octobre à 9\sh\s30\. Un empêchement ou un invité de plus \? Prévenez l'équipe du restaurant : elle peut encore modifier votre réservation\.$/u,
          ),
      )
      .toBeVisible();
    // Neither the seats left nor a cutoff line in the facts: the sentence of the ticket says it.
    await expect.element(screen.getByText(/^\d+ places? restantes?$/u)).not.toBeInTheDocument();
    await expect.element(screen.getByText(/^Réservation jusqu'au/u)).not.toBeInTheDocument();
    await expect.element(screen.getByText(/^Modifiable jusqu'au/u)).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("link", { name: "Modifier ma réservation" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Annuler ma réservation" }))
      .not.toBeInTheDocument();
  });

  it("says why nothing can be booked after the closing time, and lets staff book", async () => {
    const user = await renderRoute(`/pedagogique/${TODAY}`, cacheFor("user", closed));
    await expect
      .element(
        user.screen.getByText(
          /^Les réservations en ligne sont closes depuis le lundi 5 octobre à 9\sh\s30\. Pour réserver encore, adressez-vous à l'équipe du restaurant\.$/u,
        ),
      )
      .toBeVisible();
    await expect
      .element(user.screen.getByText(/^\d+ places? restantes?$/u))
      .not.toBeInTheDocument();
    await expect
      .element(user.screen.getByRole("button", { name: /^Réserver/u }))
      .not.toBeInTheDocument();
    await user.screen.unmount();

    // Staff still book: the facts keep the seats left and say that online booking is closed.
    const staff = await renderRoute(`/pedagogique/${TODAY}`, cacheFor("staff", closed));
    await expect
      .element(staff.screen.getByRole("button", { name: /^Réserver 1 place/u }))
      .toBeVisible();
    await expect.element(staff.screen.getByText("8 places restantes")).toBeVisible();
    await expect
      .element(staff.screen.getByText(/^Les réservations en ligne sont closes depuis le /u))
      .toBeVisible();
  });

  it("says that a cancelled service is cancelled, and its ticket that the booking went with it", async () => {
    const cancelledMenu: Service = { ...menu, status: "cancelled" };
    const { screen } = await renderRoute(
      serviceUrl,
      cacheFor("user", cancelledMenu, [myBooking(cancelledMenu, { status: "cancelled" })]),
    );
    await expect.element(screen.getByText("Ce service est annulé.")).toBeVisible();
    await expect
      .element(
        screen
          .getByRole("region", { name: "Votre réservation" })
          .getByText(
            "Le restaurant a annulé ce service, et votre réservation avec lui : vous n'avez rien à régler.",
          ),
      )
      .toBeVisible();
    await expect.element(screen.getByText(/^\d+ places? restantes?$/u)).not.toBeInTheDocument();
    await expect.element(screen.getByText(/^Réservation jusqu'au/u)).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("list", { name: "Prix d'une place" }))
      .not.toBeInTheDocument();
  });

  it("says nothing of a booking on a cancelled service the account did not book", async () => {
    const cancelledMenu: Service = { ...menu, status: "cancelled" };
    const { screen } = await renderRoute(serviceUrl, cacheFor("user", cancelledMenu));
    await expect.element(screen.getByText("Ce service est annulé.")).toBeVisible();
    await expect
      .element(screen.getByRole("region", { name: "Votre réservation" }))
      .not.toBeInTheDocument();
  });

  it("says a cancellation on a later visit no more than any other page", async () => {
    const { screen } = await renderRoute(
      serviceUrl,
      cacheFor("user", menu, [myBooking(menu, { status: "cancelled" })]),
    );
    await expect.element(screen.getByRole("button", { name: /^Réserver 1 place/u })).toBeVisible();
    await expect
      .element(screen.getByText(/^Votre réservation est annulée/u))
      .not.toBeInTheDocument();
  });

  it("says once that a full service is full, and still shows a booking on it", async () => {
    const full = menuService(30);
    const none = await renderRoute(serviceUrl, cacheFor("user", full));
    await expect.element(none.screen.getByText("Ce service est complet.")).toBeVisible();
    await expect.element(none.screen.getByText("Complet", { exact: true })).not.toBeInTheDocument();
    await expect
      .element(none.screen.getByRole("button", { name: /^Réserver/u }))
      .not.toBeInTheDocument();
    await none.screen.unmount();

    const own = await renderRoute(serviceUrl, cacheFor("user", full, [myBooking(full)]));
    await expect
      .element(own.screen.getByRole("button", { name: /^Votre réservation Confirmée 3 places/u }))
      .toBeVisible();
    await expect.element(own.screen.getByText("Ce service est complet.")).not.toBeInTheDocument();
  });

  it("ignores a cancelled booking", async () => {
    const cache = cacheFor("user", menu, [myBooking(menu, { status: "cancelled" })]);
    const { screen } = await renderRoute(serviceUrl, cache);
    await expect.element(screen.getByRole("button", { name: /^Réserver 1 place/u })).toBeVisible();
    await expect
      .element(screen.getByRole("region", { name: "Votre réservation" }))
      .not.toBeInTheDocument();
  });

  it("shows the booking button without scrolling on a 390 × 844 phone", async () => {
    await page.viewport(390, 844);
    const { screen } = await renderRoute(serviceUrl, cacheFor("user", menu));
    const button = screen.getByRole("button", { name: /^Réserver 1 place/u });
    await expect.element(button).toBeVisible();
    expect(button.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(844);
  });
});

describe("bookings of the account page", () => {
  const soon = menuService(22, "2026-10-06");
  const today = { ...menuService(3, TODAY), closesAt: TEST_NOW };
  const last = menuService(3, "2026-09-29");
  const called = cancelled(menuService(3, "2026-10-09"));

  it("opens on the profile, then the past bookings and the agents, and signing out comes last", async () => {
    const { screen } = await renderRoute("/me", sessionCache("user"));
    const headings = screen.getByRole("heading", { level: 2 });
    await expect.element(headings).toHaveLength(4);
    expect(headings.elements().map((heading) => heading.textContent)).toEqual([
      "Profil",
      "Réservations passées",
      "Agents IA connectés",
      "Connexion",
    ]);
  });

  it("leads to the home page for the bookings to come, in one line", async () => {
    const { screen, router } = await renderRoute("/me", sessionCache("user"));
    const section = screen.getByRole("region", { name: "Réservations passées" });
    await expect.element(section.getByText("Aucune réservation passée ou annulée.")).toBeVisible();
    await section
      .getByRole("link", { name: "Vos réservations à venir sont sur la page d'accueil" })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/");
    expect(router.state.location.search).toEqual({ bookings: "all" });
  });

  it("shows the 10 most recent past bookings, and more by steps through the URL", async () => {
    const bookings = Array.from({ length: 23 }, (_, index) =>
      myBooking(menuService(3, addDays("2026-09-30", -index))),
    );
    const { screen, router } = await renderRoute("/me", sessionCache("user", [], bookings));
    const section = screen.getByRole("region", { name: "Réservations passées" });
    const rows = section.getByRole("listitem");
    await expect.element(rows).toHaveLength(10);
    await expect.element(rows.nth(0).getByText("mercredi 30 septembre 2026")).toBeVisible();
    const more = section.getByRole("link", { name: "Voir les plus anciennes" });
    await more.click();
    await expect.poll(() => router.state.location.search).toEqual({ past: 20 });
    await expect.element(rows).toHaveLength(20);
    await more.click();
    await expect.element(rows).toHaveLength(23);
    await expect.element(more).not.toBeInTheDocument();
  });

  it("reads the count from the URL, and a damaged one as the first step", async () => {
    const bookings = Array.from({ length: 23 }, (_, index) =>
      myBooking(menuService(3, addDays("2026-09-30", -index))),
    );
    const deep = await renderRoute("/me?past=20", sessionCache("user", [], bookings));
    await expect
      .element(
        deep.screen.getByRole("region", { name: "Réservations passées" }).getByRole("listitem"),
      )
      .toHaveLength(20);
    await deep.screen.unmount();
    const damaged = await renderRoute("/me?past=lots", sessionCache("user", [], bookings));
    await expect
      .element(
        damaged.screen.getByRole("region", { name: "Réservations passées" }).getByRole("listitem"),
      )
      .toHaveLength(10);
  });

  it("lists the past and cancelled bookings only, the most recent first", async () => {
    const bookings = [
      myBooking(called),
      myBooking(soon),
      myBooking(today, { guests: { students: 1, staff: 0, externals: 0 } }),
      myBooking(last),
      myBooking(menuService(3, "2026-10-08"), { status: "cancelled" }),
    ];
    const cache = sessionCache("user", [], bookings);
    fillService(cache, "pedagogique", last.date, last);
    const { screen, router } = await renderRoute("/me", cache);
    const section = screen.getByRole("region", { name: "Réservations passées" });
    const rows = section.getByRole("listitem");
    await expect.element(rows).toHaveLength(3);
    await expect.element(rows.nth(0).getByText("vendredi 9 octobre 2026")).toBeVisible();
    await expect.element(rows.nth(0).getByText("Service annulé")).toBeVisible();
    await expect.element(rows.nth(1).getByText("jeudi 8 octobre 2026")).toBeVisible();
    await expect.element(rows.nth(1).getByText("Annulée")).toBeVisible();
    await expect.element(rows.nth(2).getByText("mardi 29 septembre 2026")).toBeVisible();
    await expect.element(rows.nth(2).getByText("3 couverts — 16,00 €")).toBeVisible();
    await expect.element(rows.nth(2).getByText("Confirmée")).toBeVisible();
    await expect.element(section.getByText("lundi 5 octobre 2026")).not.toBeInTheDocument();
    await expect.element(section.getByText("mardi 6 octobre 2026")).not.toBeInTheDocument();
    await expect.element(section.getByRole("link", { name: /Modifier/u })).not.toBeInTheDocument();

    await rows.nth(2).getByRole("link", { name: "mardi 29 septembre 2026" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-09-29");
  });
});

describe("home page of an account, and its filter", () => {
  const menu = menuService(22);
  const aristide = aristideService();

  it("marks a service the account booked in its row, which leads to the booking", async () => {
    const cache = sessionCache("user", [menu, aristide], [myBooking(menu)]);
    const { screen, router } = await renderRoute("/", cache);
    const agenda = screen.getByRole("region", { name: "Prochains services" });
    await expect
      .element(
        agenda.getByRole("link", { name: "mercredi 7 octobre, Aristide, sur place : réserver" }),
      )
      .toBeVisible();
    const booked = agenda.getByRole("link", {
      name: "mardi 6 octobre, Restaurant Pédagogique, sur place : réservé, 3 places",
    });
    await expect.element(booked.getByText("Réservé · 3 places")).toBeVisible();
    await expect.element(booked.getByText("Réserver")).not.toBeInTheDocument();
    await booked.click();
    await expect.poll(() => router.state.location.pathname).toBe("/pedagogique/2026-10-06");
    // It leads to the booking: its ticket unfolded.
    await expect.poll(() => router.state.location.search).toEqual({ ticket: "open" });
    await expect
      .element(screen.getByRole("button", { name: /^Votre réservation/u }))
      .toHaveAttribute("aria-expanded", "true");
  });

  it("marks an order in the row of its takeaway day", async () => {
    const takeaway = itemsService();
    const cache = sessionCache("user", [takeaway], [myOrder(takeaway)]);
    const { screen } = await renderRoute("/", cache);
    const ordered = screen.getByRole("region", { name: "Prochains services" }).getByRole("link", {
      name: "jeudi 8 octobre, Aristide, à emporter : commandé, 3 plats",
    });
    await expect.element(ordered.getByText("Commandé · 3 plats")).toBeVisible();
  });

  it("names the bookings to come above the services, the soonest first, each a ticket that leads to its service", async () => {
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
    const { screen, router } = await renderRoute("/", cache);
    const section = screen.getByRole("region", { name: "Vos réservations" });
    const rows = section.getByRole("listitem");
    await expect.element(rows).toHaveLength(3);
    await expect
      .element(rows.nth(0).getByText("lun. 5 oct. · Restaurant Pédagogique"))
      .toBeVisible();
    await expect.element(rows.nth(0).getByText("Confirmée")).toBeVisible();
    await expect.element(rows.nth(0).getByText(/^3 places · 16,00\s€ sur place$/u)).toBeVisible();
    await expect
      .element(
        rows.nth(1).getByRole("link", {
          name: /^mardi 6 octobre, Restaurant Pédagogique : 3 places · 16,00\s€ sur place$/u,
        }),
      )
      .toBeVisible();
    await rows
      .nth(2)
      .getByRole("link", { name: /^mercredi 7 octobre, Aristide : 1 place · 4,95\s€ sur place$/u })
      .click();
    await expect.poll(() => router.state.location.pathname).toBe("/aristide/2026-10-07");
    await expect.poll(() => router.state.location.search).toEqual({ ticket: "open" });
    await expect
      .element(screen.getByRole("button", { name: /^Votre réservation/u }))
      .toHaveAttribute("aria-expanded", "true");
  });

  it("names the soonest three, and the others on demand, in the URL", async () => {
    const services = ["2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09", "2026-10-12"].map(
      (date) => menuService(3, date),
    );
    const cache = sessionCache(
      "user",
      services,
      services.map((service) => myBooking(service)),
    );
    const { screen, router } = await renderRoute("/", cache);
    const section = screen.getByRole("region", { name: "Vos réservations" });
    await expect.element(section.getByRole("listitem")).toHaveLength(3);
    await section.getByRole("link", { name: "Voir les 2 autres" }).click();
    await expect.poll(() => router.state.location.search).toEqual({ bookings: "all" });
    await expect.element(section.getByRole("listitem")).toHaveLength(5);
    await section.getByRole("link", { name: "N'en voir que trois" }).click();
    await expect.element(section.getByRole("listitem")).toHaveLength(3);
  });

  it.each([
    ["a visitor", null],
    ["an account with nothing to come", "user"],
  ] as const)("shows no bookings to %s", async (_, who) => {
    const { screen } = await renderRoute("/", sessionCache(who, [menu, aristide]));
    await expect.element(screen.getByRole("link", { name: / : réserver$/u })).toHaveLength(2);
    await expect
      .element(screen.getByRole("heading", { name: "Vos réservations" }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByRole("link", { name: / : réservé/u })).not.toBeInTheDocument();
  });

  it("filters the services by restaurant, in the URL", async () => {
    const { screen, router } = await renderRoute("/", sessionCache(null, [menu, aristide]));
    const filter = screen.getByRole("group", { name: "Restaurant affiché" });
    await expect
      .element(filter.getByRole("link", { name: "Tous" }))
      .toHaveAttribute("aria-current", "true");
    // The rows of the list, not the dates of the ribbon above it.
    const rows = screen
      .getByRole("region", { name: "Prochains services" })
      .getByRole("link", { name: /, (sur place|à emporter) : /u });
    await expect.element(rows).toHaveLength(2);

    await filter.getByRole("link", { name: "Aristide" }).click();
    await expect.poll(() => router.state.location.searchStr).toBe("?restaurant=aristide");
    await expect.element(rows).toHaveLength(1);
    await expect.element(rows).toHaveAccessibleName(/^mercredi 7 octobre, Aristide,/u);

    await filter.getByRole("link", { name: "Tous" }).click();
    await expect.poll(() => router.state.location.searchStr).toBe("");
    await expect.element(rows).toHaveLength(2);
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
    await expect
      .element(
        fallback.screen.getByRole("link", { name: /^mardi 6 octobre, Restaurant Pédagogique,/u }),
      )
      .toBeVisible();
    await expect
      .element(fallback.screen.getByRole("link", { name: "Tous", exact: true }))
      .toHaveAttribute("aria-current", "true");
  });
});

// The sign-in and sign-up forms need Convex Auth, which route tests do not run: `e2e/account.spec.ts` walks them
// with a page to come back to.
describe("sign-in page", () => {
  it.each([
    ["/sign-in?redirect=%2Fpedagogique%2F2026-10-06", "/pedagogique/2026-10-06"],
    ["/sign-in", "/"],
    ["/sign-in?redirect=%2F%2Fevil.example", "/"],
  ])("%s sends a signed-in account to %s", async (url, expected) => {
    const menu = menuService(22);
    const cache = sessionCache("user", [menu]);
    fillService(cache, "pedagogique", menu.date, menu);
    const { router } = await renderRoute(url, cache);
    await expect.poll(() => router.state.location.pathname).toBe(expected);
  });
});
