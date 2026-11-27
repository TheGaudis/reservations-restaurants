import { randomUUID } from "node:crypto";

import { formatLongDate } from "@/intl/dates";

import { createAccount, openTestDay, PASSWORD, signIn, unusedDay } from "./backend";
import { expect, test } from "./fixtures";

// Sessions are checked against the real clock of the backend, and so is the closing time of a service.
test.use({ fixedTime: null });

test("a visitor signs in from a service page, books one seat, edits the booking and cancels it", async ({
  page,
}) => {
  // The backend keeps its data between runs: a new account each time, one seat, cancelled at the end.
  const email = `lea.${randomUUID()}@e2e.example`;

  await createAccount(page, email);
  await expect(page.getByText("Aucune réservation passée ou annulée.")).toBeVisible();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();

  // A day of the Restaurant Pédagogique that no other test books, booked from its card.
  const day = unusedDay();
  openTestDay("pedagogique", day);
  const date = formatLongDate(day);
  await page.goto("./?restaurant=pedagogique");
  const service = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { level: 3, name: date }) });
  await service.getByRole("link", { name: /^Réserver le/u }).click();
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: date })).toBeVisible();
  const serviceUrl = page.url();

  // A visitor is asked to sign in, and comes back to the service.
  await main.getByRole("link", { name: "Se connecter pour réserver" }).click();
  await signIn(page, email, PASSWORD);
  await expect(page).toHaveURL(serviceUrl);

  // The profile has no name and no tier yet: the page asks for them in place.
  await main.getByRole("textbox", { name: "Nom et prénom" }).fill("Léa Schmitt");
  await main.getByRole("radio", { name: "Élève" }).click();
  await main.getByRole("button", { name: "Continuer" }).click();

  await main.getByRole("button", { name: /^Réserver 1 place · 4,95\s€$/u }).click();
  await expect(page.getByText("Réservation enregistrée.")).toBeVisible();
  const booking = main.getByRole("region", { name: "Vous avez réservé" });
  await expect(booking.getByText("Élèves")).toBeVisible();
  await expect(booking.getByText(/^4,95\s€$/u)).toBeVisible();
  await expect(booking.getByText(/^Modifiable jusqu'au |^Encore modifiable$/u)).toBeVisible();

  await page.getByRole("link", { name: "Restaurants pédagogiques, accueil" }).click();
  // The home page lists the booking above the agenda, and its card of the agenda leads to it.
  const upcoming = page.getByRole("region", { name: "Vos réservations" }).getByRole("listitem");
  await expect(upcoming).toHaveCount(1);
  await expect(upcoming.getByText(date)).toBeVisible();
  await expect(upcoming.getByText(/^1 place · 4,95\s€ à régler sur place$/u)).toBeVisible();
  const booked = page
    .getByRole("article")
    .filter({ has: page.getByRole("link", { name: /^Voir ma réservation/u }) });
  await expect(booked).toHaveCount(1);
  await expect(booked.getByRole("heading", { level: 3 })).toHaveText(date);

  // Edit in place: one staff member more, and a remark.
  await booked.getByRole("link", { name: /^Voir ma réservation/u }).click();
  await main.getByRole("button", { name: "Modifier ma réservation" }).click();
  await expect(main.getByRole("textbox", { name: /^Élèves/u })).toHaveValue("1");
  await main.getByRole("button", { name: "Augmenter : Personnels" }).click();
  await main.getByRole("textbox", { name: "Remarque (facultatif)" }).fill("Une allergie aux noix");
  await main.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Réservation modifiée.")).toBeVisible();
  await expect(booking.getByText(/^11,05\s€$/u)).toBeVisible();
  await expect(booking.getByText("Une allergie aux noix")).toBeVisible();

  // Cancel: two clicks, the first one arms the button.
  await main.getByRole("button", { name: "Annuler ma réservation" }).click();
  await main.getByRole("button", { name: "Oui, annuler ma réservation" }).click();
  await expect(page.getByText(/^Votre réservation est annulée\./u)).toBeVisible();
  await expect(main.getByRole("button", { name: /^Réserver 1 place · 4,95\s€$/u })).toBeVisible();

  await page.getByRole("link", { name: "Mon compte" }).click();
  const bookings = page.getByRole("region", { name: "Réservations passées" });
  const row = bookings.getByRole("listitem").filter({ hasText: date });
  await expect(row.getByText("Annulée")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Élève" })).toBeChecked();
});
