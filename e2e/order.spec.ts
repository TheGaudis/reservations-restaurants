import { randomUUID } from "node:crypto";

import { formatLongDate } from "@/intl/dates";

import { agendaRow, openAgendaAt } from "./agenda";
import { createAccount, openTestDay, unusedDay } from "./backend";
import { expect, test } from "./fixtures";

// Sessions are checked against the real clock of the backend, and so is the closing time of a day.
test.use({ fixedTime: null });

test("an account orders two items with options, finds the order on the day and the home page, changes it and cancels it", async ({
  page,
}) => {
  const email = `ana.${randomUUID()}@e2e.example`;
  await createAccount(page, email);

  // A takeaway day of Aristide that no other test orders on.
  const day = unusedDay();
  openTestDay("aristide", day, "items");
  const date = formatLongDate(day);
  await openAgendaAt(page, "aristide", day);
  const row = agendaRow(page, "aristide", day, "commander");
  await expect(row.getByText("Lasagnes maison")).toBeVisible();
  // A row opens its day, where the items are read in full and ordered.
  await row.click();
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: date })).toBeVisible();

  // The profile has no name yet: the page asks for it under the list.
  await main.getByRole("textbox", { name: "Nom et prénom" }).fill("Ana Petit");
  await main.getByRole("radio", { name: "Élève" }).click();
  await main.getByRole("button", { name: "Continuer" }).click();

  // The list is the form: two lasagne with fries, a bowl without onions.
  const lasagne = main.getByRole("button", { name: "Ajouter une portion : Lasagnes maison" });
  await lasagne.click();
  await lasagne.click();
  await main.getByRole("radio", { name: "Frites" }).first().click();
  await expect(main.getByText("1 choix à faire")).toBeVisible();
  await main.getByRole("radio", { name: "Frites" }).nth(1).click();
  await main.getByRole("button", { name: "Ajouter une portion : Bowl végétarien" }).click();
  await main.getByRole("checkbox", { name: "Oignons" }).click();
  await expect(main.getByText(/^3 plats · 14,50\s€$/u)).toBeVisible();
  await main.getByRole("button", { name: "Commander", exact: true }).click();

  await expect(page.getByText("Commande enregistrée.")).toBeVisible();
  await expect(main.getByRole("heading", { level: 1, name: date })).toBeVisible();
  // The ticket of the order, unfolded: the confirmation.
  const order = main.getByRole("region", { name: "Votre commande" });
  await expect(order.getByText("2 × Lasagnes maison")).toBeVisible();
  await expect(order.getByText("Frites")).toBeVisible();
  await expect(order.getByText("1 × Bowl végétarien")).toBeVisible();
  await expect(order.getByText("Oignons")).toBeVisible();
  await expect(order.getByText(/^14,50\s€$/u)).toBeVisible();

  // The home page lists it with the bookings to come, and marks it in its row, which leads to it.
  await openAgendaAt(page, "aristide", day);
  const upcoming = page
    .getByRole("region", { name: "Vos réservations" })
    .getByRole("listitem")
    .filter({ hasText: date });
  await expect(upcoming.getByText(/^3 plats · 14,50\s€$/u)).toBeVisible();
  await agendaRow(page, "aristide", day, "commandé, 3 plats").click();

  // Change it, in the list: a cookie more. The ticket is folded on a later visit.
  await main.getByRole("button", { name: /^Votre commande/u }).click();
  await main.getByRole("link", { name: "Modifier ma commande" }).click();
  await expect(main.getByRole("radio", { name: "Frites" }).nth(1)).toBeChecked();
  await expect(main.getByRole("checkbox", { name: "Oignons" })).toBeChecked();
  await main.getByRole("button", { name: "Ajouter une portion : Cookie aux noix" }).click();
  await expect(main.getByText(/^4 plats · 16,00\s€$/u)).toBeVisible();
  await main.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Commande modifiée.")).toBeVisible();
  await expect(order.getByText("1 × Cookie aux noix")).toBeVisible();
  await expect(order.getByText(/^16,00\s€$/u)).toBeVisible();

  // Cancel: two clicks, the first one arms the button.
  await main.getByRole("button", { name: "Annuler ma commande" }).click();
  await main.getByRole("button", { name: "Oui, annuler ma commande" }).click();
  await expect(page.getByText(/^Votre commande est annulée\./u)).toBeVisible();
  await expect(
    main.getByRole("button", { name: "Ajouter une portion : Cookie aux noix" }),
  ).toBeVisible();
});
