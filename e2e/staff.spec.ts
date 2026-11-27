import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import { addDays, dayOfMonth, mondayOf } from "@/domain/dates";
import { formatLongDate } from "@/intl/dates";

import { convexRun, createAccount, openTestDay, unusedDay } from "./backend";
import { expect, test } from "./fixtures";

// A4 landscape in PDF points (1/72 in): 297 × 210 mm.
const A4_LANDSCAPE = { width: 842, height: 595 };

/** The size of each page of the PDF Chromium prints of the page, read from its `/MediaBox` entries. */
async function pdfPages(page: Page): Promise<{ width: number; height: number }[]> {
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  return [...pdf.matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/gu)].map((match) => ({
    width: Math.round(Number(match[1])),
    height: Math.round(Number(match[2])),
  }));
}

// Sessions are checked against the real clock of the backend.
test.use({ fixedTime: null });

test("a staff member creates a day as a draft and publishes it, books on it from the public page, finds the booking on the staff page, edits the day, books for others, prints the sheets and cancels the day, then runs a takeaway day", async ({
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

  // The planning is the home of the staff area; a staff member who is not an admin has no tabs.
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Espace équipe" })).toHaveCount(0);
  await main.getByRole("link", { name: "Nouveau jour" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nouveau jour" })).toBeVisible();

  // An empty form is refused field by field, the restaurant first.
  await page.getByRole("button", { name: "Créer le brouillon" }).click();
  await expect(page.getByText("Choisissez le restaurant.")).toBeVisible();
  await expect(page.getByText("Choisissez au moins un jour.")).toBeVisible();

  // The day of the run, asked as the page of a day without a service would. It starts as a draft.
  await page.goto(`./staff/open?restaurant=pedagogique&date=${day}`);
  await expect(page.getByRole("radio", { name: "Restaurant Pédagogique" })).toBeChecked();
  const days = page.getByRole("group", { name: "Jours" });
  await expect(days.getByRole("button", { name: longDay, exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Créer le brouillon" }).click();
  await expect(page.getByText(`Brouillon créé : ${longDay}.`)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));
  const draft = main.getByRole("region", { name: "Brouillon : invisible pour les usagers" });
  await expect(draft.getByText("Ajoutez le menu")).toBeVisible();
  await expect(draft.getByRole("button", { name: "Publier" })).toBeDisabled();
  await expect(main.getByRole("link", { name: "Voir la page publique" })).toHaveCount(0);
  const strip = page.getByRole("navigation", { name: "Jours proches" });
  await expect(
    strip.getByRole("link", {
      name: `${longDay}, Restaurant Pédagogique : brouillon, suivi par vous`,
    }),
  ).toHaveAttribute("aria-current", "page");

  // Its creator follows it: « Mes jours » on the planning keeps it, and the filter stays on the way to the day and
  // back. The page of a day has no filters.
  await expect(main.getByRole("button", { name: "Ne plus suivre" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Mes jours" })).toHaveCount(0);
  await strip.getByRole("link", { name: "Planning" }).click();
  await expect(page).toHaveURL(new RegExp(`/staff\\?from=${mondayOf(day)}#day-${day}$`, "u"));
  await page.getByRole("link", { name: "Mes jours" }).click();
  await expect(page).toHaveURL(new RegExp(`/staff\\?from=${mondayOf(day)}&days=mine`, "u"));
  const followedDraft = new RegExp(`^${longDay}, Restaurant Pédagogique : brouillon`, "u");
  await main.getByRole("link", { name: followedDraft }).click();
  await expect(page).toHaveURL(new RegExp(`/staff/pedagogique/${day}\\?days=mine$`, "u"));
  await expect(main.getByRole("link", { name: /^Retour/u })).toHaveCount(0);

  // Nobody else sees a draft: its public page is that of a day without service.
  await page.goto(`./pedagogique/${day}`);
  await expect(main.getByText("Le restaurant n'ouvre pas ce jour-là.")).toBeVisible();
  await main.getByRole("link", { name: "Gérer" }).click();
  await expect(page).toHaveURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));

  // Filled in from the edit page, then published.
  await main.getByRole("link", { name: "Modifier le service" }).click();
  await expect(main.getByRole("heading", { level: 1, name: "Modifier le service" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Élève", exact: true })).toHaveValue("4,95");
  await expect(page.getByRole("button", { name: "Jour", exact: true })).toHaveText(longDay);
  await expect(page.getByLabel("Heure")).toHaveValue("10:00");
  await page
    .getByRole("textbox", { name: "Menu du jour" })
    .fill("Velouté de potimarron\nSuprême de volaille\nTarte fine aux pommes");
  await page.getByRole("textbox", { name: "Thème du jour (optionnel)" }).fill("Automne");
  await page.getByRole("textbox", { name: "Nombre de couverts disponibles" }).fill("24");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Service enregistré.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));
  await draft.getByRole("button", { name: "Publier" }).click();
  await expect(page.getByText("Jour publié : les usagers le voient.")).toBeVisible();
  await expect(draft).toHaveCount(0);
  await expect(main.getByRole("heading", { level: 1, name: longDay })).toBeVisible();
  await expect(main.getByText("0 / 24 réservé")).toBeVisible();
  await expect(main.getByText("Aucune réservation pour l'instant.")).toBeVisible();
  await expect(main.getByText("Suprême de volaille")).toBeVisible();
  await expect(main.getByText(`Le ${longDay} à 10:00`)).toBeVisible();
  await expect(main.getByText(/^Réservations en ligne ouvertes jusqu'au /u)).toBeVisible();
  await expect(
    strip.getByRole("link", { name: `${longDay}, Restaurant Pédagogique : 0 / 24 réservé` }),
  ).toHaveAttribute("aria-current", "page");

  // Nobody booked yet: the day can go back to draft, and be published again.
  await main.getByRole("button", { name: "Repasser en brouillon" }).click();
  await expect(draft.getByText("Il est prêt", { exact: false })).toBeVisible();
  await draft.getByRole("button", { name: "Publier" }).click();
  await expect(main.getByText("0 / 24 réservé")).toBeVisible();

  // The planning, from the strip: the list on the week of the day, then the month. A tapped date is picked, and its
  // day opens from the week beside the grid; the month stays the view of the staff area.
  await strip.getByRole("link", { name: "Planning" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
  const planned = new RegExp(`^${longDay}, Restaurant Pédagogique : 0 / 24 réservé`, "u");
  await expect(main.getByRole("link", { name: planned })).toBeVisible();
  await main.getByRole("link", { name: "Mois", exact: true }).click();
  await expect(page).toHaveURL(/\/staff\?view=month&on=/u);
  await main.getByRole("link", { name: new RegExp(`^${longDay} :`, "u") }).click();
  await expect(page).toHaveURL(new RegExp(`/staff\\?view=month&on=${day}$`, "u"));
  await main
    .getByRole("region", { name: /^Semaine du/u })
    .getByRole("link", { name: planned })
    .click();
  await expect(page).toHaveURL(new RegExp(`/staff/pedagogique/${day}\\?view=month$`, "u"));
  await strip.getByRole("link", { name: "Planning" }).click();
  await expect(page).toHaveURL(new RegExp(`/staff\\?view=month&on=${day}$`, "u"));
  await page.goto(`./staff/pedagogique/${day}`);

  // The same day cannot be created twice: the calendar shows it taken, and does not choose it.
  await page.goto(`./staff/open?restaurant=pedagogique&date=${day}`);
  await expect(days.getByRole("button", { name: `${longDay}, déjà pris` })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await expect(page.getByText("Aucun jour choisi.")).toBeVisible();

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
  await expect(main.getByRole("region", { name: "Votre réservation" })).toBeVisible();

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

  // The two sheets to print, each on an A4 page, without the frame of the site.
  await main.getByRole("link", { name: "Imprimer" }).click();
  await expect(page).toHaveURL(new RegExp(`/staff/pedagogique/${day}/print$`, "u"));
  const room = main.getByRole("region", { name: "Salle · Restaurant Pédagogique" });
  const kitchen = main.getByRole("region", { name: "Cuisine · Restaurant Pédagogique" });
  // Two rows of headers, then the bookings by name.
  const rows = room.getByRole("row");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(2)).toContainText("Dominique Lambert");
  await expect(rows.nth(3)).toContainText("Zoé Petit");
  await expect(room.getByText("4 / 30 couverts réservés")).toBeVisible();
  await expect(room.getByText(/^Imprimé le /u)).toBeVisible();
  await expect(kitchen.getByText("Observations (1)")).toBeVisible();
  await expect(kitchen.getByText("Sans gluten")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("banner")).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Espace équipe" })).toBeHidden();
  await expect(main.getByRole("button", { name: "Imprimer" })).toBeHidden();
  await expect(room).toBeVisible();
  // Each sheet is as wide as the paper.
  expect((await kitchen.boundingBox())?.width).toBe((await room.boundingBox())?.width);
  expect(await pdfPages(page)).toStrictEqual([A4_LANDSCAPE, A4_LANDSCAPE]);
  await page.emulateMedia({ media: null });
  await main.getByRole("link", { name: "Retour au service" }).click();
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
  // Two takeaway drafts of Aristide at once, that day and the one beside it, in the same month: the planning opens
  // on the first. The one of that day is discarded: the day is free again.
  const beside = dayOfMonth(day) === 1 ? addDays(day, 1) : addDays(day, -1);
  const first = beside < day ? beside : day;
  await page.goto(`./staff/open?restaurant=aristide&date=${day}`);
  await page.getByRole("radio", { name: "Plats à emporter" }).click();
  await days.getByRole("button", { name: formatLongDate(beside), exact: true }).click();
  await page.getByRole("button", { name: "Créer 2 brouillons" }).click();
  await expect(page.getByText("2 brouillons créés.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/staff\\?from=${mondayOf(first)}#day-${first}$`, "u"));
  await page.goto(`./staff/aristide/${day}`);
  await expect(draft.getByText("Ajoutez au moins un plat")).toBeVisible();
  await draft.getByRole("button", { name: "Supprimer le brouillon" }).click();
  await draft
    .getByRole("button", { name: "Supprimer ce brouillon et tout ce qu'il contient ?" })
    .click();
  await expect(page.getByText("Brouillon supprimé.")).toBeVisible();
  // Back on the planning, on the week of that day.
  await expect(page).toHaveURL(new RegExp(`/staff\\?from=${mondayOf(day)}#day-${day}$`, "u"));
  await expect(page.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();

  // A takeaway day of Aristide, the same day: an order typed by hand, changed, printed, then cancelled.
  openTestDay("aristide", day, "items");
  await page.goto(`./staff/aristide/${day}`);
  const orders = main.getByRole("region", { name: "Commandes" });
  await expect(orders.getByText("Commande de démonstration")).toBeVisible();
  await main.getByRole("link", { name: "Ajouter une commande" }).click();
  await expect(main.getByRole("heading", { level: 1, name: "Ajouter une commande" })).toBeVisible();
  await main.getByRole("textbox", { name: "Nom et prénom" }).fill("Zoé Petit");
  const more = main.getByRole("button", { name: "Ajouter une portion : Lasagnes maison" });
  await more.click();
  await more.click();
  await main.getByRole("radio", { name: "Frites" }).click();
  await main
    .getByRole("button", { name: "Ajouter des Lasagnes maison avec d'autres choix" })
    .click();
  await main.getByRole("radio", { name: "Salade verte" }).nth(1).click();
  await main.getByRole("textbox", { name: "Remarque (facultatif)" }).fill("Sans gluten");
  await main.getByRole("button", { name: /^Ajouter la commande · 13,50\s€$/u }).click();
  await expect(page.getByText("Commande ajoutée pour Zoé Petit.")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/staff/aristide/${day}$`, "u"));
  const lasagne = main.getByRole("listitem").filter({ hasText: "Lasagnes maison" }).first();
  await expect(lasagne.getByText("3 / 12 commandés")).toBeVisible();
  await expect(lasagne.getByText("Garniture : 2 Frites et 1 Salade verte")).toBeVisible();

  await main.getByRole("link", { name: "Modifier la commande de Zoé Petit" }).click();
  await expect(
    main.getByRole("textbox", { name: "Quantité : Lasagnes maison", exact: true }),
  ).toHaveValue("2");
  await main.getByRole("button", { name: "Ajouter une portion : Cookie aux noix" }).click();
  await main.getByRole("button", { name: /^Enregistrer · 15,00\s€$/u }).click();
  await expect(page.getByText("Commande modifiée.")).toBeVisible();

  await main.getByRole("link", { name: "Imprimer" }).click();
  const pickUp = main.getByRole("region", { name: "Retrait · Aristide" });
  const pickUpRows = pickUp.getByRole("table").first().getByRole("row");
  await expect(pickUpRows).toHaveCount(3);
  await expect(pickUpRows.nth(2)).toContainText("Zoé Petit");
  await expect(pickUpRows.nth(2)).toContainText("1 × Cookie aux noix");
  const takeawayKitchen = main.getByRole("region", { name: "Cuisine · Aristide" });
  await expect(takeawayKitchen.getByText("2 Frites")).toBeVisible();
  await expect(takeawayKitchen.getByText("Sans gluten")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(pickUp).toBeVisible();
  // The recap by item, the total and the signature stay together: they may take a page of their own.
  const takeawayPages = await pdfPages(page);
  expect(takeawayPages.length).toBeGreaterThanOrEqual(2);
  expect(new Set(takeawayPages.map((size) => `${size.width} × ${size.height}`))).toStrictEqual(
    new Set(["842 × 595"]),
  );
  await page.emulateMedia({ media: null });
  await main.getByRole("link", { name: "Retour au service" }).click();
  const zoeOrder = orders.getByRole("listitem").filter({ hasText: "Zoé Petit" }).first();
  await zoeOrder.getByRole("button", { name: "Annuler" }).click();
  await zoeOrder.getByRole("button", { name: "Annuler la commande de Zoé Petit ?" }).click();
  await expect(page.getByText("Commande de Zoé Petit annulée.")).toBeVisible();
  await expect(orders.getByText("1 commande annulée")).toBeVisible();
});
