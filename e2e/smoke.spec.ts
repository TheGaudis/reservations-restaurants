import { expect, test } from "./fixtures";

// The backend holds the demo data of `seed:demo`: its services are dated after the day it ran, so after the frozen
// clock of the tests too.

test("the home page lists the seeded services, and one leads to its page", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
  // No count of the rows: the backend keeps the days that other specs open, run after run, and the later months
  // fold. The first service to book leads to its page.
  const first = page
    .getByRole("region", { name: "Prochains services" })
    .getByRole("link", { name: /, sur place : réserver$/u })
    .first();
  await expect(first.getByText(/^Élève\d+,\d{2}\s€$/u)).toBeVisible();
  await expect(first.getByText(/^Jusqu'à /u)).toBeVisible();

  const [day = "", restaurant = ""] = ((await first.getAttribute("aria-label")) ?? "").split(", ");
  await first.click();
  await expect(page).toHaveURL(/\/(aristide|pedagogique)\/\d{4}-\d{2}-\d{2}$/u);
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { level: 1, name: new RegExp(`^${day}`, "u") }),
  ).toBeVisible();
  await expect(main.getByText(restaurant, { exact: true })).toBeVisible();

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
