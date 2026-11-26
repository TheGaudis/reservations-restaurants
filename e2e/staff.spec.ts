import { randomUUID } from "node:crypto";

import { formatLongDate } from "@/intl/dates";

import { convexRun, createAccount, unusedDay } from "./backend";
import { expect, test } from "./fixtures";

// Sessions are checked against the real clock of the backend.
test.use({ fixedTime: null });

test("a staff member opens a day, books on it from the public page, finds the booking on the staff page, edits the day, books for others and cancels the day", async ({
  page,
  consoleLog,
}) => {
  const email = `staff.${randomUUID()}@e2e.example`;
  const day = unusedDay();
  const longDay = formatLongDate(day);

  await createAccount(page, email);

  // A new account is a user: the staff area stays closed until an admin names it.
  const header = page.getByRole("navigation", { name: "Navigation principale" });
  await expect(header.getByRole("link", { name: "Équipe" })).toHaveCount(0);
  convexRun("users:setRole", { email, role: "staff" });
  await header.getByRole("link", { name: "Équipe" }).click();
  await expect(page).toHaveURL(/\/staff$/u);

  const staffNav = page.getByRole("navigation", { name: "Espace équipe" });
  await staffNav.getByRole("link", { name: "Ouvrir un jour" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ouvrir un jour" })).toBeVisible();

  // An empty form is refused field by field, the restaurant first.
  await page.getByRole("button", { name: "Ouvrir ce jour" }).click();
  await expect(page.getByText("Choisissez le restaurant.")).toBeVisible();
  await expect(page.getByText("Indiquez le menu du jour.")).toBeVisible();
  await expect(page.getByText("Indiquez un nombre de couverts supérieur à 0.")).toBeVisible();

  // The day of the run, asked as the page of a day without a service would.
  await page.goto(`./staff/open?restaurant=pedagogique&date=${day}`);
  await expect(page.getByRole("radio", { name: "Restaurant Pédagogique" })).toBeChecked();
  await expect(page.getByRole("textbox", { name: "Élève", exact: true })).toHaveValue("4,95");
  await expect(page.getByRole("button", { name: "Date", exact: true })).toHaveText(longDay);
  await expect(page.getByRole("button", { name: "Jour", exact: true })).toHaveText(longDay);
  await expect(page.getByLabel("Heure")).toHaveValue("10:00");
  await page
    .getByRole("textbox", { name: "Menu du jour" })
    .fill("Velouté de potimarron\nSuprême de volaille\nTarte fine aux pommes");
  await page.getByRole("textbox", { name: "Thème du jour (optionnel)" }).fill("Automne");
  await page.getByRole("textbox", { name: "Nombre de couverts disponibles" }).fill("24");
  await page.getByRole("button", { name: "Ouvrir ce jour" }).click();

  await expect(page.getByText(`Jour ouvert : ${longDay}.`)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: longDay })).toBeVisible();
  await expect(main.getByText("0 / 24 réservé")).toBeVisible();
  await expect(main.getByText("Aucune réservation pour l'instant.")).toBeVisible();
  await expect(main.getByText("Suprême de volaille")).toBeVisible();
  await expect(main.getByText(`Le ${longDay} à 10:00`)).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Jours à venir" })
      .getByRole("link", { name: `${longDay}, Restaurant Pédagogique : 0 / 24 réservé` }),
  ).toHaveAttribute("aria-current", "page");

  // The same day cannot be opened twice.
  await page.goto(`./staff/open?restaurant=pedagogique&date=${day}`);
  await page.getByRole("textbox", { name: "Menu du jour" }).fill("Autre menu");
  await page.getByRole("textbox", { name: "Nombre de couverts disponibles" }).fill("10");
  await page.getByRole("button", { name: "Ouvrir ce jour" }).click();
  await expect(
    page.getByText("Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour."),
  ).toBeVisible();

  // Staff book for themselves through the public page, which leads back to the staff page.
  await page.goto(`./staff/pedagogique/${day}`);
  await page.getByRole("link", { name: "Voir la page publique" }).click();
  await expect(page).toHaveURL(new RegExp(`/pedagogique/${day}$`, "u"));
  await expect(main.getByRole("heading", { level: 1, name: longDay })).toBeVisible();
  await expect(main.getByText("Automne")).toBeVisible();
  await main.getByRole("textbox", { name: "Nom et prénom" }).fill("Dominique Lambert");
  await main.getByRole("radio", { name: "Personnel" }).click();
  await main.getByRole("button", { name: "Continuer" }).click();
  await main.getByRole("button", { name: /^Réserver 1 place · 6,10\s€$/u }).click();
  await expect(main.getByRole("region", { name: "Vous avez réservé" })).toBeVisible();

  await page.getByRole("link", { name: "Gérer" }).click();
  await expect(page).toHaveURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));
  await expect(main.getByText("1 / 24 réservé")).toBeVisible();
  const bookings = main.getByRole("region", { name: "Réservations" });
  await expect(bookings.getByText("Dominique Lambert")).toBeVisible();
  await expect(bookings.getByText("1 personnel")).toBeVisible();

  // Edit the day: the prices are fixed by the booking, the seats cannot go below it.
  await main.getByRole("link", { name: "Modifier le service" }).click();
  await expect(main.getByRole("heading", { level: 1, name: "Modifier le service" })).toBeVisible();
  await expect(
    main.getByText("Des personnes ont réservé à ces prix : ils ne changent plus."),
  ).toBeVisible();
  await main.getByRole("textbox", { name: "Menu du jour" }).fill("Gratin dauphinois");
  await main.getByRole("textbox", { name: "Nombre de couverts disponibles" }).fill("30");
  await main.getByLabel("Heure").fill("09:30");
  await main.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Service enregistré.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));
  await expect(main.getByText("1 / 30 réservé")).toBeVisible();
  await expect(main.getByText("Gratin dauphinois")).toBeVisible();
  await expect(main.getByText(`Le ${longDay} à 09:30`)).toBeVisible();

  // A booking typed for someone without an account.
  await main.getByRole("link", { name: "Ajouter une réservation" }).click();
  await expect(
    main.getByRole("heading", { level: 1, name: "Ajouter une réservation" }),
  ).toBeVisible();
  await main.getByRole("textbox", { name: "Nom et prénom" }).fill("Zoé Petit");
  await main.getByRole("textbox", { name: "Classe ou service (facultatif)" }).fill("1 CAP");
  await main.getByRole("textbox", { name: /^Élèves/u }).fill("2");
  await main.getByRole("textbox", { name: "Remarque (facultatif)" }).fill("Sans gluten");
  await main.getByRole("button", { name: "Ajouter la réservation" }).click();
  await expect(page.getByText("Réservation ajoutée pour Zoé Petit.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));
  await expect(main.getByText("3 / 30 réservés")).toBeVisible();
  await expect(bookings.getByText("Sans gluten")).toBeVisible();

  // An account found by its name keeps one booking per service. The Convex client logs the refusal.
  consoleLog.allow(/accountAlreadyBooked/u);
  await main.getByRole("link", { name: "Ajouter une réservation" }).click();
  await main.getByRole("textbox", { name: "Nom et prénom" }).fill("Dominique Lamb");
  await main.getByRole("button", { name: "Réserver pour le compte de Dominique Lambert" }).click();
  await main.getByRole("textbox", { name: /^Élèves/u }).fill("1");
  await main.getByRole("button", { name: "Ajouter la réservation" }).click();
  await expect(
    main.getByText(
      "Ce compte a déjà une réservation pour ce service : modifiez-la dans la liste du jour.",
    ),
  ).toBeVisible();
  await main.getByRole("link", { name: "Annuler" }).click();

  // Changed, then cancelled from its row, the booking frees its seats and stays in the list.
  await main.getByRole("link", { name: "Modifier la réservation de Zoé Petit" }).click();
  await expect(main.getByRole("textbox", { name: "Nom et prénom" })).toHaveValue("Zoé Petit");
  await main.getByRole("textbox", { name: /^Élèves/u }).fill("3");
  await main.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Réservation modifiée.")).toBeVisible();
  await expect(main.getByText("4 / 30 réservés")).toBeVisible();
  const zoe = bookings.getByRole("listitem").filter({ hasText: "Zoé Petit" });
  await zoe.getByRole("button", { name: "Annuler" }).click();
  await zoe.getByRole("button", { name: "Annuler la réservation de Zoé Petit ?" }).click();
  await expect(page.getByText("Réservation de Zoé Petit annulée.")).toBeVisible();
  await expect(main.getByText("1 / 30 réservé")).toBeVisible();
  await expect(bookings.getByText("1 réservation annulée")).toBeVisible();

  // Cancelling the day takes the staff member's own booking with it, after a confirmation that counts it.
  await main.getByRole("link", { name: "Annuler le service" }).click();
  await expect(main.getByRole("heading", { level: 1, name: "Annuler le service ?" })).toBeVisible();
  await expect(
    main.getByText("Annuler ce service annule aussi sa réservation en cours (1 couvert)."),
  ).toBeVisible();
  await main.getByRole("button", { name: "Annuler le service" }).click();
  await expect(page.getByText("Service annulé, avec sa réservation.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));
  await expect(main.getByText("Ce service est annulé.")).toBeVisible();
  await expect(main.getByText("0 / 30 réservé")).toBeVisible();
  await expect(bookings.getByText("2 réservations annulées")).toBeVisible();
  await expect(main.getByRole("link", { name: "Ajouter une réservation" })).toHaveCount(0);

  await page.goto(`./pedagogique/${day}`);
  await expect(main.getByText("Ce service est annulé.")).toBeVisible();
  await page.goto("./me");
  await expect(main.getByText("Service annulé")).toBeVisible();
});
