import { expect, test } from "./fixtures";

test("the home page shows its title", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
});

test("a deep link to an unknown path shows the not-found page", async ({ page }) => {
  await page.goto("./unknown");
  await expect(page.getByRole("heading", { level: 1, name: "Page introuvable" })).toBeVisible();
});
