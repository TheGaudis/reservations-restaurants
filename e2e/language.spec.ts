import { expect, test } from "./fixtures";

test("a visitor reads the site in Alsatian, after a reload too, then back in French", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();

  await page
    .getByRole("group", { name: "Langue du site" })
    .getByRole("button", { name: "Elsässisch" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Reservierunge" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "gsw-FR");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Reservierunge" })).toBeVisible();

  await page
    .getByRole("group", { name: "Sproch vun de Sit" })
    .getByRole("button", { name: "Français" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
});
