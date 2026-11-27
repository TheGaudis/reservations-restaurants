import type { QueryClient } from "@tanstack/react-query";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { myBookingsQuery, type MyBooking } from "@/features/booking/bookings-query";
import type { ItemsService, Service } from "@/features/services/services-query";
import type { Role } from "@/features/session/me";
import { myOrder } from "@/test/bookings";
import { TEST_NOW } from "@/test/clock";
import { mockMutations } from "@/test/mutations";
import { renderRoute } from "@/test/render";
import { itemsService } from "@/test/services";
import { fillService, patchMe, sessionCache } from "@/test/session";

// The loaders read « today » and « now » from the clock: Monday 5 October 2026, 9:30 in Paris.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

// Thursday 8 October 2026: lasagne with a required filling and 3 left, a bowl sold out, a cookie with 20 left.
const day = itemsService();
const [lasagne, , cookie] = day.detail.items;
const serviceUrl = "/aristide/2026-10-08";
const orderUrl = "/aristide/2026-10-08/book";

function cacheFor(
  who: Role | null,
  service: Service = day,
  bookings: MyBooking[] = [],
): QueryClient {
  return sessionCache(who, [service], bookings);
}

describe("a takeaway day on its page", () => {
  it("asks a visitor to sign in, and the sign-in page comes back to the day", async () => {
    const { screen, router } = await renderRoute(serviceUrl, cacheFor(null));
    await expect
      .element(screen.getByText("Déjà commandé ? Connectez-vous pour voir votre commande."))
      .toBeVisible();
    await screen.getByRole("link", { name: "Se connecter pour commander" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
    expect(router.state.location.search).toEqual({ redirect: serviceUrl });
  });

  it("leads an account to the order page", async () => {
    const { screen, router } = await renderRoute(serviceUrl, cacheFor("user"));
    await screen.getByRole("link", { name: "Commander" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(orderUrl);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Commander" }))
      .toBeVisible();
  });

  it("shows the order, with its lines, choices and amount, and cancels it", async () => {
    const order = myOrder(day, { observation: "Sans gluten" });
    const cache = cacheFor("user", day, [order]);
    const calls = mockMutations((name) => {
      if (name === "bookings:cancel") {
        cache.setQueryData(myBookingsQuery.queryKey, [{ ...order, status: "cancelled" }]);
      }
    });
    const { screen } = await renderRoute(serviceUrl, cache);
    const view = screen.getByRole("region", { name: "Vous avez commandé" });
    await expect.element(view.getByText("2 × Lasagnes")).toBeVisible();
    await expect.element(view.getByText("Frites")).toBeVisible();
    await expect.element(view.getByText("1 × Lasagnes")).toBeVisible();
    await expect.element(view.getByText("Salade")).toBeVisible();
    await expect.element(view.getByText("Sans gluten")).toBeVisible();
    await expect.element(view.getByText("À régler sur place")).toBeVisible();
    await expect.element(view.getByText(/^13,50\s€$/u)).toBeVisible();
    await expect
      .element(view.getByText(/^Modifiable jusqu'au jeudi 8 octobre à 10\sh\s00$/u))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Modifier ma commande" }))
      .toHaveAttribute("href", orderUrl);

    await screen.getByRole("button", { name: "Annuler ma commande" }).click();
    await screen.getByRole("button", { name: "Oui, annuler ma commande" }).click();
    await expect.poll(() => calls).toEqual([["bookings:cancel", { serviceId: day.id }]]);
    await expect.element(screen.getByText(/^Votre commande est annulée\./u)).toBeVisible();
    await expect.element(screen.getByRole("link", { name: "Commander" })).toBeVisible();
  });

  it("says that every item is sold out", async () => {
    const soldOut = itemsService(
      "2026-10-08",
      day.detail.items.map((item) => ({ ...item, left: 0 })),
    );
    const { screen } = await renderRoute(serviceUrl, cacheFor("user", soldOut));
    await expect.element(screen.getByText("Tous les plats de ce jour sont épuisés.")).toBeVisible();
    await expect.element(screen.getByRole("link", { name: "Commander" })).not.toBeInTheDocument();
  });
});

describe("a takeaway day that takes no order", () => {
  it("says since when orders are closed, without the portions left", async () => {
    const closed = { ...day, closesAt: TEST_NOW - 1 };
    const { screen } = await renderRoute(serviceUrl, cacheFor("user", closed));
    await expect
      .element(
        screen.getByText(
          /^Les commandes en ligne sont closes depuis le lundi 5 octobre à 9\sh\s29\. Pour commander encore, adressez-vous à l'équipe du restaurant\.$/u,
        ),
      )
      .toBeVisible();
    await expect.element(screen.getByText(/restants?$|^Épuisé$/u)).not.toBeInTheDocument();
    await expect.element(screen.getByText(/^Commande jusqu'au/u)).not.toBeInTheDocument();
  });

  it("says what to do about an order past the cutoff", async () => {
    const closed = { ...day, closesAt: TEST_NOW - 1 };
    const { screen } = await renderRoute(serviceUrl, cacheFor("user", closed, [myOrder(closed)]));
    await expect
      .element(
        screen.getByText(
          /^Les commandes en ligne sont closes depuis le .*\. Un empêchement \? Prévenez l'équipe du restaurant : elle peut encore modifier votre commande\.$/u,
        ),
      )
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Annuler ma commande" }))
      .not.toBeInTheDocument();
  });

  it("says that a cancelled day is cancelled, with the order the account held on it", async () => {
    const cancelled: ItemsService = { ...day, status: "cancelled" };
    const { screen } = await renderRoute(
      serviceUrl,
      cacheFor("user", cancelled, [myOrder(cancelled, { status: "cancelled" })]),
    );
    await expect.element(screen.getByText("Ce jour est annulé.")).toBeVisible();
    await expect
      .element(screen.getByText("Votre commande est annulée avec lui : vous n'avez rien à régler."))
      .toBeVisible();
    await expect.element(screen.getByText(/restants?$/u)).not.toBeInTheDocument();
  });
});

describe("the order page", () => {
  it("says its day once, in the way back to it, as the staff pages do", async () => {
    const { screen, router } = await renderRoute(orderUrl, cacheFor("user"));
    const main = screen.getByRole("main");
    await expect.element(main.getByRole("heading", { level: 1, name: "Commander" })).toBeVisible();
    const back = main.getByRole("link", { name: "Retour au jeudi 8 octobre 2026, Aristide" });
    await expect.element(back).toBeVisible();
    expect(back.element().textContent).toMatch(/^jeu\.\s8\soct\.\s·\sAristide$/u);
    await expect
      .element(main.getByText("jeudi 8 octobre 2026", { exact: true }))
      .not.toBeInTheDocument();
    await expect
      .poll(() => document.title)
      .toMatch(/^Commander · jeu\.\s8\soct\.\s· Aristide · Restaurants pédagogiques$/u);
    await back.click();
    await expect.poll(() => router.state.location.pathname).toBe(serviceUrl);
  });

  it("sends a visitor to sign in and back", async () => {
    const { router } = await renderRoute(orderUrl, cacheFor(null));
    await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
    expect(router.state.location.search).toEqual({ redirect: orderUrl });
  });

  it("orders two lines of one item with different choices, and another item", async () => {
    const calls = mockMutations();
    const { screen, router } = await renderRoute(orderUrl, cacheFor("user"));
    const lasagneBlock = screen.getByRole("region", { name: "Lasagnes" });
    await expect.element(lasagneBlock.getByText("3 restants")).toBeVisible();
    await expect
      .element(screen.getByRole("region", { name: "Bowl végétarien" }).getByText("Épuisé"))
      .toBeVisible();
    await expect
      .element(screen.getByRole("textbox", { name: "Quantité : Bowl végétarien" }))
      .not.toBeInTheDocument();
    // The options open with the first portion.
    await expect
      .element(screen.getByRole("radiogroup", { name: "Garniture, 1 au choix" }))
      .not.toBeInTheDocument();
    await screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" }).click();
    await screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" }).click();
    await expect.element(screen.getByRole("button", { name: "Commander · 9,00 €" })).toBeVisible();

    // Other choices mean nothing before a first one.
    await expect
      .element(screen.getByRole("button", { name: "Ajouter des Lasagnes avec d'autres choix" }))
      .not.toBeInTheDocument();
    // Without a filling, the form says so at the filling, which takes the focus, and sends nothing.
    await screen.getByRole("button", { name: "Commander · 9,00 €" }).click();
    const filling = screen.getByRole("radiogroup", { name: "Garniture, 1 au choix" });
    await expect.element(screen.getByText("Faites un choix.")).toBeVisible();
    await expect.element(filling).toHaveAccessibleDescription("Faites un choix.");
    await expect.element(screen.getByRole("radio", { name: "Frites" })).toHaveFocus();
    expect(calls).toEqual([]);
    await screen.getByRole("radio", { name: "Frites" }).click();

    // A third lasagne with salad is another line; none is left after it.
    await screen.getByRole("button", { name: "Ajouter des Lasagnes avec d'autres choix" }).click();
    const second = screen.getByRole("radiogroup", { name: "Garniture, 1 au choix" }).nth(1);
    await second.getByRole("radio", { name: "Salade" }).click();
    await expect
      .element(screen.getByRole("button", { name: "Ajouter des Lasagnes avec d'autres choix" }))
      .not.toBeInTheDocument();
    await screen.getByRole("button", { name: "Ajouter une portion : Cookie" }).click();
    await screen.getByRole("textbox", { name: "Remarque (facultatif)" }).fill("Sans couverts");
    await screen.getByRole("button", { name: "Commander · 15,00 €" }).click();

    await expect.poll(() => calls).toHaveLength(1);
    expect(calls[0]).toEqual([
      "orders:order",
      {
        serviceId: day.id,
        lines: [
          {
            itemId: lasagne?.id,
            quantity: 2,
            selections: [{ groupId: "filling", choiceIds: ["fries"] }],
          },
          {
            itemId: lasagne?.id,
            quantity: 1,
            selections: [{ groupId: "filling", choiceIds: ["salad"] }],
          },
          { itemId: cookie?.id, quantity: 1, selections: [] },
        ],
        observation: "Sans couverts",
      },
    ]);
    await expect.element(screen.getByText("Commande enregistrée.")).toBeVisible();
    await expect.poll(() => router.state.location.pathname).toBe(serviceUrl);
  });

  it("names the item sold out meanwhile and keeps what was chosen", async () => {
    mockMutations(() => {
      throw new ConvexError({ code: "soldOut", itemId: lasagne?.id, left: 1 });
    });
    const { screen, router } = await renderRoute(orderUrl, cacheFor("user"));
    await screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" }).click();
    await screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" }).click();
    await screen.getByRole("radio", { name: "Salade" }).click();
    await screen.getByRole("button", { name: "Commander · 9,00 €" }).click();
    await expect
      .element(screen.getByText("Lasagnes : il n'en reste qu'une portion."))
      .toBeVisible();
    await expect
      .element(screen.getByRole("textbox", { name: "Quantité : Lasagnes" }))
      .toHaveValue("2");
    await expect.element(screen.getByRole("radio", { name: "Salade" })).toBeChecked();
    expect(router.state.location.pathname).toBe(orderUrl);
  });

  it("says that nothing was chosen", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute(orderUrl, cacheFor("user"));
    // The button states no amount while nothing is chosen, and stays the same button.
    const submit = screen.getByRole("button", { name: "Commander", exact: true });
    await expect.element(submit).toBeEnabled();
    await submit.click();
    await expect.element(screen.getByText("Choisissez au moins un plat.")).toBeVisible();
    await screen.getByRole("button", { name: "Ajouter une portion : Cookie" }).click();
    await expect.element(screen.getByRole("button", { name: "Commander · 1,50 €" })).toBeVisible();
    expect(calls).toEqual([]);
  });

  it("changes the order, prefilled with its lines and choices", async () => {
    const order = myOrder(day, { observation: "Sans gluten" });
    const calls = mockMutations();
    const { screen, router } = await renderRoute(orderUrl, cacheFor("user", day, [order]));
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Modifier ma commande" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("textbox", { name: "Quantité : Lasagnes" }))
      .toHaveValue("2");
    await expect
      .element(screen.getByRole("textbox", { name: "Quantité : Lasagnes, choix 2" }))
      .toHaveValue("1");
    await expect.element(screen.getByRole("radio", { name: "Frites" }).first()).toBeChecked();
    await expect.element(screen.getByRole("radio", { name: "Salade" }).nth(1)).toBeChecked();
    await expect
      .element(screen.getByRole("textbox", { name: "Remarque (facultatif)" }))
      .toHaveValue("Sans gluten");
    // Its own 3 portions come on top of the 3 left.
    await screen.getByRole("button", { name: "Retirer ces choix" }).click();
    await screen.getByRole("textbox", { name: "Quantité : Lasagnes" }).fill("6");
    await screen.getByRole("button", { name: "Enregistrer · 27,00 €" }).click();
    await expect.poll(() => calls).toHaveLength(1);
    expect(calls[0]).toEqual([
      "orders:update",
      {
        serviceId: day.id,
        lines: [
          {
            itemId: lasagne?.id,
            quantity: 6,
            selections: [{ groupId: "filling", choiceIds: ["fries"] }],
          },
        ],
        observation: "Sans gluten",
      },
    ]);
    await expect.element(screen.getByText("Commande modifiée.")).toBeVisible();
    await expect.poll(() => router.state.location.pathname).toBe(serviceUrl);
  });

  it("leaves a change without saving through « Garder ma commande », back to the day", async () => {
    const calls = mockMutations();
    const { screen, router } = await renderRoute(orderUrl, cacheFor("user", day, [myOrder(day)]));
    await screen.getByRole("button", { name: "Ajouter une portion : Cookie" }).click();
    await screen.getByRole("link", { name: "Garder ma commande" }).click();
    await expect.poll(() => router.state.location.pathname).toBe(serviceUrl);
    expect(calls).toEqual([]);
  });

  it("offers no « Garder ma commande » on a new order", async () => {
    const { screen } = await renderRoute(orderUrl, cacheFor("user"));
    await expect.element(screen.getByRole("heading", { level: 1 })).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Garder ma commande" }))
      .not.toBeInTheDocument();
  });

  it("asks an account without a name for it first", async () => {
    const { screen } = await renderRoute(orderUrl, patchMe(cacheFor("user"), { name: "" }));
    await expect
      .element(screen.getByText("Avant votre première commande, complétez votre profil."))
      .toBeVisible();
    await expect.element(screen.getByRole("textbox", { name: "Nom et prénom" })).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /^Commander/u }))
      .not.toBeInTheDocument();
  });

  it("says that orders are closed after the cutoff, with no form", async () => {
    const closed = { ...day, closesAt: TEST_NOW - 1 };
    const { screen } = await renderRoute(orderUrl, cacheFor("user", closed));
    await expect
      .element(screen.getByText(/^Les commandes en ligne sont closes depuis le /u))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /^Commander/u }))
      .not.toBeInTheDocument();
  });

  it("says that a day without a takeaway service takes no order", async () => {
    const cache = cacheFor("user");
    fillService(cache, "aristide", "2026-10-09", null);
    const { screen } = await renderRoute("/aristide/2026-10-09/book", cache);
    await expect
      .element(screen.getByText("Ce jour ne prend pas de commande à emporter."))
      .toBeVisible();
  });
});
