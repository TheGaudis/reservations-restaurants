import { expect, test } from "./fixtures";

// The backend holds the demo data of `seed:demo`: its services are dated after the day it ran, so after the frozen
// clock of the tests too.

test("the home page lists the seeded services, and one leads to its page", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
  // No count of the rows: the backend keeps the days that other specs open, run after run.
  const seeded = page
    .getByRole("region", { name: "Prochains services" })
    .getByRole("link", { name: /, Aristide, sur place : réserver$/u })
    .filter({ hasText: "Salade de chèvre chaud" });
  await expect(seeded).toHaveCount(1);
  await expect(seeded.getByText("Aristide")).toBeVisible();
  await expect(seeded.getByText(/^dès 4,95\s€$/u)).toBeVisible();
  await expect(seeded.getByText(/^Jusqu'à /u)).toBeVisible();

  const day = ((await seeded.getAttribute("aria-label")) ?? "").split(",")[0] ?? "";
  await seeded.click();
  await expect(page).toHaveURL(/\/aristide\/\d{4}-\d{2}-\d{2}$/u);
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { level: 1, name: new RegExp(`^${day}`, "u") }),
  ).toBeVisible();
  await expect(main.getByText("Aristide", { exact: true })).toBeVisible();
  await expect(main.getByText(/Salade de chèvre chaud/u)).toBeVisible();

  await main.getByRole("link", { name: "Prochains services" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
});

test.describe("on a 390 × 844 phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("a visitor sees the first bookable service of the home page without scrolling", async ({
    page,
  }) => {
    await page.goto("./");
    const book = page
      .getByRole("region", { name: "Prochains services" })
      .getByRole("link", { name: / : (réserver|commander)$/u })
      .first();
    // Its action is drawn at the end of its row: the whole row shows.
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
