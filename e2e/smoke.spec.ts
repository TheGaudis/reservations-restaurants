import { expect, test } from "./fixtures";

// The backend holds the demo data of `seed:demo`: its services are dated after the day it ran, so after the frozen
// clock of the tests too.

test("the home page lists the seeded services, and one leads to its page", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
  // No count of the cards: the backend keeps the days that other specs open, run after run.
  const takeaway = page.getByRole("article").filter({ hasText: "Lasagnes" });
  await expect(takeaway).toHaveCount(1);
  await expect(takeaway.getByText("Aristide")).toBeVisible();
  await expect(takeaway.getByText("Épuisé")).toBeVisible();

  await takeaway.getByRole("heading", { level: 2 }).getByRole("link").click();
  await expect(page).toHaveURL(/\/aristide\/\d{4}-\d{2}-\d{2}$/u);
  await expect(page.getByRole("heading", { level: 1, name: "Aristide" })).toBeVisible();
  // The calendar shows the week of the service. A takeaway day is not ordered online yet: its card has no link.
  await expect(page.getByRole("gridcell", { selected: true })).toBeVisible();
  const card = page.getByRole("article");
  await expect(card.getByText("Lasagnes")).toBeVisible();
  await expect(card.getByText("La commande en ligne arrive bientôt.")).toBeVisible();
  await expect(card.getByRole("link", { name: "Réserver" })).toHaveCount(0);
});

test("a deep link to a page reserved to staff asks a visitor to sign in", async ({ page }) => {
  await page.goto("./staff");
  await expect(page.getByRole("heading", { level: 1, name: "Connexion requise" })).toBeVisible();
});

test("a deep link to an unknown path shows the not-found page", async ({ page }) => {
  await page.goto("./unknown/path");
  await expect(page.getByRole("heading", { level: 1, name: "Page introuvable" })).toBeVisible();
});
