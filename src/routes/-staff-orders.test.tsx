import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { staffServiceQuery } from "@/features/staff/staff-service-query";
import { TEST_NOW } from "@/test/clock";
import { mockMutations } from "@/test/mutations";
import { renderRoute } from "@/test/render";
import { itemsService } from "@/test/services";
import { sessionCache } from "@/test/session";
import { itemsStaffService } from "@/test/staff-services";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: TEST_NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

// Thursday 8 October 2026 at Aristide: 7 lasagne ordered (5 with fries, 2 with salad), 6 bowls, 4 active orders.
const day = "/staff/aristide/2026-10-08";
const service = itemsService();

function withOrders() {
  const cache = sessionCache("staff", [service]);
  cache.setQueryData(
    staffServiceQuery("aristide", "2026-10-08").queryKey,
    itemsStaffService(service),
  );
  return cache;
}

describe("the orders of a takeaway day as staff", () => {
  it("lists the orders by name with their lines, remark and amount, the cancelled one folded", async () => {
    const { screen } = await renderRoute(day, withOrders());
    const orders = screen.getByRole("region", { name: "Commandes" });
    const zoe = orders.getByRole("listitem").filter({ hasText: "Zoé Petit" }).first();
    await expect.element(zoe.getByText("1 CAP")).toBeVisible();
    await expect.element(zoe.getByText("2 × Lasagnes")).toBeVisible();
    await expect.element(zoe.getByText("Frites", { exact: true })).toBeVisible();
    await expect.element(zoe.getByText("Sans gluten")).toBeVisible();
    await expect.element(zoe.getByText(/^13,50\s€$/u)).toBeVisible();
    await expect.element(orders.getByText("1 commande annulée")).toBeVisible();
    await expect.element(orders.getByRole("link", { name: "Ajouter une commande" })).toBeVisible();
  });

  it("cancels an order after a second tap", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute(day, withOrders());
    const zoe = screen.getByRole("listitem").filter({ hasText: "Zoé Petit" }).first();
    await zoe.getByRole("button", { name: "Annuler" }).click();
    await zoe.getByRole("button", { name: "Annuler la commande de Zoé Petit ?" }).click();
    await expect
      .poll(() => calls)
      .toEqual([["staffBookings:cancel", { bookingId: "order-Zoé Petit-active", session: null }]]);
    await expect.element(screen.getByText("Commande de Zoé Petit annulée.")).toBeVisible();
  });

  it("adds an order for a typed name, past the cutoff, and goes back to the day", async () => {
    vi.setSystemTime(service.closesAt + 1);
    const calls = mockMutations();
    const { screen, router } = await renderRoute(`${day}/add`, withOrders());
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Ajouter une commande" }))
      .toBeVisible();
    await screen.getByRole("textbox", { name: "Nom et prénom" }).fill("Jules Petit");
    await screen.getByRole("button", { name: "Ajouter une portion : Cookie" }).click();
    await screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" }).click();
    await screen.getByRole("radio", { name: "Salade" }).click();
    await screen.getByRole("button", { name: "Ajouter la commande · 6,00 €" }).click();
    await expect.poll(() => calls).toHaveLength(1);
    expect(calls[0]).toEqual([
      "staffOrders:add",
      {
        session: null,
        serviceId: service.id,
        for: { name: "Jules Petit", className: "" },
        lines: [
          {
            itemId: "item-Lasagnes",
            quantity: 1,
            selections: [{ groupId: "filling", choiceIds: ["salad"] }],
          },
          { itemId: "item-Cookie", quantity: 1, selections: [] },
        ],
        observation: "",
      },
    ]);
    await expect.element(screen.getByText("Commande ajoutée pour Jules Petit.")).toBeVisible();
    await expect.poll(() => router.state.location.pathname).toBe(day);
  });

  it("asks for a name, and names an item sold out meanwhile", async () => {
    mockMutations(() => {
      throw new ConvexError({ code: "soldOut", itemId: "item-Lasagnes", left: 0 });
    });
    const { screen } = await renderRoute(`${day}/add`, withOrders());
    await screen.getByRole("button", { name: "Ajouter une portion : Lasagnes" }).click();
    await screen.getByRole("radio", { name: "Frites" }).click();
    await screen.getByRole("button", { name: /^Ajouter la commande/u }).click();
    await expect.element(screen.getByText("Indiquez le nom de la personne.")).toBeVisible();
    await screen.getByRole("textbox", { name: "Nom et prénom" }).fill("Jules Petit");
    await screen.getByRole("button", { name: /^Ajouter la commande/u }).click();
    await expect.element(screen.getByText("Lasagnes : il n'en reste plus.")).toBeVisible();
  });

  it("changes an order, prefilled, its typed name included", async () => {
    const calls = mockMutations();
    const { screen } = await renderRoute(`${day}/bookings/order-Zoé Petit-active`, withOrders());
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Modifier une commande" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("textbox", { name: "Nom et prénom" }))
      .toHaveValue("Zoé Petit");
    await expect
      .element(screen.getByRole("textbox", { name: "Quantité : Lasagnes" }))
      .toHaveValue("2");
    await expect
      .element(screen.getByRole("textbox", { name: "Quantité : Lasagnes, choix 2" }))
      .toHaveValue("1");
    await screen.getByRole("button", { name: "Ajouter une portion : Cookie" }).click();
    await screen.getByRole("button", { name: "Enregistrer · 15,00 €" }).click();
    await expect.poll(() => calls).toHaveLength(1);
    expect(calls[0]).toEqual([
      "staffOrders:update",
      {
        bookingId: "order-Zoé Petit-active",
        lines: [
          {
            itemId: "item-Lasagnes",
            quantity: 2,
            selections: [{ groupId: "filling", choiceIds: ["fries"] }],
          },
          {
            itemId: "item-Lasagnes",
            quantity: 1,
            selections: [{ groupId: "filling", choiceIds: ["salad"] }],
          },
          { itemId: "item-Cookie", quantity: 1, selections: [] },
        ],
        observation: "Sans gluten",
        typed: { name: "Zoé Petit", className: "1 CAP" },
      },
    ]);
  });

  it("prints the orders to hand out and what the kitchen prepares", async () => {
    const { screen } = await renderRoute(`${day}/print`, withOrders());
    const pickUp = screen.getByRole("region", { name: "Retrait · Aristide" });
    const rows = pickUp.getByRole("table").first().getByRole("row");
    // The header and the four active orders, by name.
    await expect.element(rows).toHaveLength(5);
    await expect.element(pickUp.getByText("Par client (4)")).toBeVisible();
    await expect.element(rows.nth(1).getByText("Ana Petit")).toBeVisible();
    await expect.element(rows.nth(4).getByText("2 × Lasagnes")).toBeVisible();
    // Every item of the day, with what is ordered of it and what that amounts to.
    const items = pickUp.getByRole("table").nth(1).getByRole("row");
    await expect.element(items).toHaveLength(4);
    await expect.element(items.nth(1).getByText("Lasagnes")).toBeVisible();
    await expect.element(items.nth(1).getByText("7 / 10")).toBeVisible();
    await expect.element(items.nth(1).getByText(/^31,50\s€$/u)).toBeVisible();
    await expect.element(pickUp.getByText(/^4 commandes · 13 portions · 64,50\s€$/u)).toBeVisible();
    const kitchen = screen.getByRole("region", { name: "Cuisine · Aristide" });
    await expect.element(kitchen.getByText("7 / 10")).toBeVisible();
    await expect.element(kitchen.getByText("5 Frites")).toBeVisible();
    await expect.element(kitchen.getByText("2 Salade")).toBeVisible();
    await expect.element(kitchen.getByText("Remarques (1)")).toBeVisible();
  });
});
