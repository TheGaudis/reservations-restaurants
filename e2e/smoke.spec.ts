import { expect, test } from "./fixtures";

// The backend holds the demo data of `seed:demo`: its services are dated after the day it ran, so after the frozen
// clock of the tests too.

test("the home page lists the seeded services, and one leads to its page", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
  // No count of the cards: the backend keeps the days that other specs open, run after run.
  const seeded = page.getByRole("article").filter({ hasText: "Salade de chèvre chaud" });
  await expect(seeded).toHaveCount(1);
  await expect(seeded.getByText("Aristide")).toBeVisible();

  await expect(
    seeded.getByText(/^Élève 4,95\s€ · Personnel 6,10\s€ · Extérieur 9,90\s€$/u),
  ).toBeVisible();
  await expect(seeded.getByText(/^Réservation jusqu'au /u)).toBeVisible();

  const day = (await seeded.getByRole("heading", { level: 3 }).textContent()) ?? "";
  await seeded.getByRole("heading", { level: 3 }).getByRole("link").click();
  await expect(page).toHaveURL(/\/aristide\/\d{4}-\d{2}-\d{2}$/u);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: day })).toBeVisible();
  await expect(main.getByText("Aristide", { exact: true })).toBeVisible();
  await expect(main.getByText(/Salade de chèvre chaud/u)).toBeVisible();

  await main.getByRole("link", { name: "Tous les services" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
});

test.describe("on a 390 × 844 phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("a visitor sees the first bookable service of the home page without scrolling", async ({
    page,
  }) => {
    await page.goto("./");
    const book = page
      .getByRole("article")
      .getByRole("link", { name: /^Réserver le/u })
      .first();
    // Its action is the last line of its card: the whole card shows.
    await expect(book).toBeInViewport({ ratio: 1 });
  });
});

test("a deep link to a page reserved to staff sends a visitor to sign in", async ({ page }) => {
  await page.goto("./staff");
  await expect(page.getByRole("heading", { level: 1, name: "Connexion" })).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in\?redirect=%2Fstaff$/u);
});

test("a deep link to an unknown path shows the not-found page", async ({ page }) => {
  await page.goto("./unknown/path");
  await expect(page.getByRole("heading", { level: 1, name: "Page introuvable" })).toBeVisible();
});
