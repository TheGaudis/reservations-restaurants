import type { QueryClient } from "@tanstack/react-query";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locator } from "vitest/browser";

import { myBookingsQuery, type MyBooking } from "@/features/booking/bookings-query";
import type { ItemsService, Service } from "@/features/services/services-query";
import type { Role } from "@/features/session/me";
import { myOrder } from "@/test/bookings";
import { TEST_NOW } from "@/test/clock";
import { mockMutations } from "@/test/mutations";
import { renderRoute } from "@/test/render";
import { itemsService } from "@/test/services";
import { patchMe, sessionCache } from "@/test/session";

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

function cacheFor(
  who: Role | null,
  service: Service = day,
  bookings: MyBooking[] = [],
): QueryClient {
  return sessionCache(who, [service], bookings);
}

/** The ticket of the account's order, above the card. */
function ticket(screen: { getByRole: Locator["getByRole"] }) {
  return screen.getByRole("region", { name: "Votre commande" });
}

describe("a takeaway day for a visitor", () => {
  it("lists the items to read, and the sign-in page comes back to the day", async () => {
    const { screen, router } = await renderRoute(serviceUrl, cacheFor(null));
    await expect.element(screen.getByText("3 restants")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByText("Déjà commandé ? Connectez-vous pour voir votre commande."))
      .toBeVisible();
    await screen.getByRole("link", { name: "Se connecter pour commander" }).click();
    await expect.poll(() => router.state.location.pathname).toBe("/sign-in");
    expect(router.state.location.search).toEqual({ redirect: serviceUrl });
  });
});

describe("ordering on the page of the day", () => {
  it("orders two lasagne with different fillings and a cookie, then shows the order as its ticket", async () => {
    const cache = cacheFor("user");
    const calls = mockMutations((name) => {
      if (name === "orders:order") {
        cache.setQueryData(myBookingsQuery.queryKey, [myOrder(day)]);
      }
    });
    const { screen } = await renderRoute(serviceUrl, cache);
    await expect
      .element(screen.getByText(/^Commande jusqu'au jeudi 8 octobre à 10\sh\s00$/u))
      .toBeVisible();
    await expect.element(screen.getByText("Épuisé")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Ajouter une portion : Bowl végétarien" }))
      .not.toBeInTheDocument();
    const add = screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" });
    await add.click();
    await add.click();
    // Each portion has its row of fillings, which says « à choisir » quietly until one is picked.
    const first = screen.getByRole("radiogroup", { name: "Garniture, 1 au choix, 1re portion" });
    const second = screen.getByRole("radiogroup", { name: "Garniture, 1 au choix, 2e portion" });
    await expect.element(first).toHaveAccessibleDescription("à choisir");
    await expect.element(screen.getByText("2 choix à faire")).toBeVisible();
    await expect.element(screen.getByText(/^2 plats · 9,00\s€$/u)).toBeVisible();
    // The stock line says what + can still add.
    await expect.element(screen.getByText("1 restant")).toBeVisible();

    await first.getByRole("radio", { name: "Frites" }).click();
    await second.getByRole("radio", { name: "Salade" }).click();
    await expect.element(screen.getByText(/choix à faire$/u)).not.toBeInTheDocument();
    await add.click();
    await screen
      .getByRole("radiogroup", { name: "Garniture, 1 au choix, 3e portion" })
      .getByRole("radio", { name: "Frites" })
      .click();
    await expect
      .element(screen.getByText("Les 3 dernières portions sont dans votre commande"))
      .toBeVisible();
    await expect.element(add).toBeDisabled();
    await screen.getByRole("button", { name: "Ajouter une portion : Cookie" }).click();

    // The order as it will read once sent, portions with the same filling merged, before the remark.
    const summary = screen.getByRole("region", { name: "Votre commande" });
    await expect.element(summary.getByText("2 × Lasagnes")).toBeVisible();
    await expect.element(summary.getByText(/^9,00\s€$/u)).toBeVisible();
    await expect.element(summary.getByText("1 × Lasagnes")).toBeVisible();
    await expect.element(summary.getByText("1 × Cookie")).toBeVisible();
    await expect.element(screen.getByText(/^4 plats · 15,00\s€$/u)).toBeVisible();

    await screen.getByRole("textbox", { name: "Remarque (facultatif)" }).fill("Sans couverts");
    await screen.getByRole("button", { name: "Commander", exact: true }).click();
    await expect.poll(() => calls).toHaveLength(1);
    expect(calls[0]).toEqual([
      "orders:order",
      {
        session: null,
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
    // The ticket is the confirmation: open, with the focus; the list is to read again.
    await expect.element(ticket(screen).getByText("2 × Lasagnes")).toBeVisible();
    await expect.element(ticket(screen)).toHaveFocus();
    await expect
      .element(screen.getByRole("button", { name: "Ajouter une portion : Cookie" }))
      .not.toBeInTheDocument();
  });

  it("marks a filling still to choose as an error once one sends, and focuses it", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute(serviceUrl, cacheFor("user"));
    const add = screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" });
    await add.click();
    await expect.element(screen.getByText("1 choix à faire")).toBeVisible();
    await screen.getByRole("button", { name: "Commander", exact: true }).click();
    const filling = screen.getByRole("radiogroup", { name: "Garniture, 1 au choix" });
    await expect.element(filling).toHaveAccessibleDescription("Faites un choix.");
    // The quiet word gives way to the error in the row; the summary still says what waits.
    await expect.element(filling.getByText("à choisir")).not.toBeInTheDocument();
    await expect.element(screen.getByRole("radio", { name: "Frites" })).toHaveFocus();
    expect(calls).toEqual([]);
  });

  it("keeps a portion added after a refused send quiet until the next send", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute(serviceUrl, cacheFor("user"));
    const add = screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" });
    const send = screen.getByRole("button", { name: "Commander", exact: true });
    await add.click();
    await send.click();
    await expect
      .element(screen.getByRole("radiogroup", { name: "Garniture, 1 au choix" }))
      .toHaveAccessibleDescription("Faites un choix.");
    await expect.element(screen.getByRole("radio", { name: "Frites" })).toHaveFocus();

    // A portion added after the refusal has not been sent yet: its filling is still to choose, not an error.
    await add.click();
    const first = screen.getByRole("radiogroup", { name: "Garniture, 1 au choix, 1re portion" });
    const second = screen.getByRole("radiogroup", { name: "Garniture, 1 au choix, 2e portion" });
    await expect.element(second).toHaveAccessibleDescription("à choisir");
    await expect.element(first).toHaveAccessibleDescription("Faites un choix.");
    await expect.element(screen.getByText("2 choix à faire")).toBeVisible();

    await first.getByRole("radio", { name: "Frites" }).click();
    await expect.element(first).not.toHaveAccessibleDescription("Faites un choix.");
    await expect.element(second).toHaveAccessibleDescription("à choisir");
    await second.getByRole("radio", { name: "Salade" }).click();
    await send.click();
    await expect.poll(() => calls).toHaveLength(1);
  });

  it("says that nothing was chosen, from a bar that is not held at the bottom yet", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute(serviceUrl, cacheFor("user"));
    await expect.element(screen.getByText("Aucun plat choisi")).toBeVisible();
    await screen.getByRole("button", { name: "Commander", exact: true }).click();
    await expect.element(screen.getByText("Choisissez au moins un plat.")).toBeVisible();
    expect(calls).toEqual([]);
  });

  it("names the item sold out meanwhile and keeps what was chosen", async () => {
    mockMutations(() => {
      throw new ConvexError({ code: "soldOut", itemId: lasagne?.id, left: 1 });
    });
    const { screen, router } = await renderRoute(serviceUrl, cacheFor("user"));
    const add = screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" });
    await add.click();
    await add.click();
    await screen.getByRole("radio", { name: "Salade" }).first().click();
    await screen.getByRole("radio", { name: "Salade" }).nth(1).click();
    await screen.getByRole("button", { name: "Commander", exact: true }).click();
    await expect
      .element(screen.getByText("Lasagnes : il n'en reste qu'une portion."))
      .toBeVisible();
    await expect.element(screen.getByText(/^2 plats · 9,00\s€$/u)).toBeVisible();
    expect(router.state.location.pathname).toBe(serviceUrl);
  });

  it("asks an account without a name for it first, under the list", async () => {
    const { screen } = await renderRoute(serviceUrl, patchMe(cacheFor("user"), { name: "" }));
    await expect
      .element(screen.getByText("Avant votre première commande, complétez votre profil."))
      .toBeVisible();
    await expect.element(screen.getByText("3 restants")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Commander", exact: true }))
      .not.toBeInTheDocument();
  });

  it("leads an old link of the order page to the day", async () => {
    const { router } = await renderRoute(`${serviceUrl}/book`, cacheFor("user"));
    await expect.poll(() => router.state.location.pathname).toBe(serviceUrl);
  });
});

describe("the order of the account", () => {
  it("is one line of a ticket on a later visit, which unfolds, in the URL", async () => {
    const order = myOrder(day, { observation: "Sans gluten" });
    const { screen, router } = await renderRoute(serviceUrl, cacheFor("user", day, [order]));
    const line = screen.getByRole("button", {
      name: /^Votre commande Confirmée 3 plats · 13,50\s€ sur place$/u,
    });
    await expect.element(line).toHaveAttribute("aria-expanded", "false");
    await expect.element(ticket(screen).getByText("2 × Lasagnes")).not.toBeVisible();
    // Someone who ordered reads the list without the portions left.
    await expect.element(screen.getByText(/restants?$/u)).not.toBeInTheDocument();
    await line.click();
    await expect.element(line).toHaveAttribute("aria-expanded", "true");
    expect(router.state.location.search).toEqual({ ticket: "open" });
    const view = ticket(screen);
    await expect.element(view.getByText("2 × Lasagnes")).toBeVisible();
    await expect.element(view.getByText("Frites")).toBeVisible();
    await expect.element(view.getByText("Sans gluten")).toBeVisible();
    await expect.element(view.getByText(/^13,50\s€$/u)).toBeVisible();
    await expect
      .element(view.getByText(/^Modifiable jusqu'au jeudi 8 octobre à 10\sh\s00$/u))
      .toBeVisible();
  });

  it("opens unfolded from a link that asks it", async () => {
    const { screen } = await renderRoute(
      `${serviceUrl}?ticket=open`,
      cacheFor("user", day, [myOrder(day)]),
    );
    await expect.element(ticket(screen).getByText("2 × Lasagnes")).toBeVisible();
  });

  it("changes in the list, prefilled, and « back » leaves the change", async () => {
    const order = myOrder(day, { observation: "Sans gluten" });
    const calls = mockMutations();
    const { screen, router } = await renderRoute(
      `${serviceUrl}?ticket=open`,
      cacheFor("user", day, [order]),
    );
    await screen.getByRole("link", { name: "Modifier ma commande" }).click();
    expect(router.state.location.search).toEqual({ change: true });
    // The ticket is one line of what is saved; the list is the form, with the order in it.
    await expect
      .element(screen.getByRole("button", { name: /^Votre commande/u }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByText(/^3 plats · 13,50\s€$/u)).toBeVisible();
    await expect
      .element(
        screen
          .getByRole("radiogroup", { name: "Garniture, 1 au choix, 3e portion" })
          .getByRole("radio", { name: "Salade" }),
      )
      .toBeChecked();
    await expect
      .element(screen.getByRole("textbox", { name: "Remarque (facultatif)" }))
      .toHaveValue("Sans gluten");
    // Its own 3 portions come on top of the 3 left: the stock line says what + still adds.
    await expect.element(screen.getByText("3 restants")).toBeVisible();
    await screen.getByRole("button", { name: "Retirer une portion : Lasagnes" }).click();
    await screen.getByRole("button", { name: "Ajouter une portion : Cookie" }).click();
    await screen.getByRole("button", { name: "Enregistrer" }).click();
    await expect.poll(() => calls).toHaveLength(1);
    expect(calls[0]).toEqual([
      "orders:update",
      {
        session: null,
        serviceId: day.id,
        lines: [
          {
            itemId: lasagne?.id,
            quantity: 2,
            selections: [{ groupId: "filling", choiceIds: ["fries"] }],
          },
          { itemId: cookie?.id, quantity: 1, selections: [] },
        ],
        observation: "Sans gluten",
      },
    ]);
    await expect.element(screen.getByText("Commande modifiée.")).toBeVisible();
    await expect.poll(() => router.state.location.search).toEqual({});
  });

  it("leaves a change without saving through « Garder ma commande »", async () => {
    const calls = mockMutations();
    const { screen, router } = await renderRoute(
      `${serviceUrl}?change=true`,
      cacheFor("user", day, [myOrder(day)]),
    );
    await screen.getByRole("button", { name: "Ajouter une portion : Cookie" }).click();
    await screen.getByRole("link", { name: "Garder ma commande" }).click();
    await expect.poll(() => router.state.location.search).toEqual({ ticket: "open" });
    await expect.element(ticket(screen).getByText("2 × Lasagnes")).toBeVisible();
    expect(calls).toEqual([]);
  });

  it("cancels it from the foot of its ticket, which then says so while the page stays open", async () => {
    const order = myOrder(day);
    const cache = cacheFor("user", day, [order]);
    const calls = mockMutations((name) => {
      if (name === "bookings:cancel") {
        cache.setQueryData(myBookingsQuery.queryKey, [{ ...order, status: "cancelled" }]);
      }
    });
    const { screen } = await renderRoute(`${serviceUrl}?ticket=open`, cache);
    await screen.getByRole("button", { name: "Annuler ma commande" }).click();
    await screen.getByRole("button", { name: "Oui, annuler ma commande" }).click();
    await expect
      .poll(() => calls)
      .toEqual([["bookings:cancel", { serviceId: day.id, session: null }]]);
    await expect
      .element(
        ticket(screen).getByText(/^Votre commande est annulée\. Vous pouvez commander de nouveau/u),
      )
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /^Votre commande Annulée 3 plats$/u }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Ajouter une portion : Cookie" }))
      .toBeVisible();
  });
});

describe("a takeaway day that takes no order", () => {
  it("says that every item is sold out", async () => {
    const soldOut = itemsService(
      "2026-10-08",
      day.detail.items.map((item) => ({ ...item, left: 0 })),
    );
    const { screen } = await renderRoute(serviceUrl, cacheFor("user", soldOut));
    await expect.element(screen.getByText("Tous les plats de ce jour sont épuisés.")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Commander", exact: true }))
      .not.toBeInTheDocument();
  });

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

  it("opens the ticket of an order past the cutoff on whom to tell, without a way to change it", async () => {
    const closed = { ...day, closesAt: TEST_NOW - 1 };
    const { screen } = await renderRoute(serviceUrl, cacheFor("user", closed, [myOrder(closed)]));
    await expect
      .element(
        ticket(screen).getByText(
          /^Les commandes en ligne sont closes depuis le .*\. Un empêchement \? Prévenez l'équipe du restaurant : elle peut encore modifier votre commande\.$/u,
        ),
      )
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Annuler ma commande" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("link", { name: "Modifier ma commande" }))
      .not.toBeInTheDocument();
  });

  it("says that a cancelled day is cancelled, and its ticket that the order went with it", async () => {
    const cancelled: ItemsService = { ...day, status: "cancelled" };
    const { screen } = await renderRoute(
      serviceUrl,
      cacheFor("user", cancelled, [myOrder(cancelled, { status: "cancelled" })]),
    );
    await expect.element(screen.getByText("Ce jour est annulé.")).toBeVisible();
    await expect
      .element(
        ticket(screen).getByText(
          "Le restaurant a annulé ce jour, et votre commande avec lui : vous n'avez rien à régler.",
        ),
      )
      .toBeVisible();
    await expect.element(screen.getByText(/restants?$/u)).not.toBeInTheDocument();
  });
});
