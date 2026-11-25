import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import { formatLongDate } from "@/intl/dates";

import { openTestDay, requestSignUp, signUpLink, unusedDay } from "./backend";
import { expect, test } from "./fixtures";

// Sessions are checked against the real clock of the backend, and so is the closing time of a service.
test.use({ fixedTime: null });

/**
 * The pages a visitor goes through, in order: each change of path in a tab is a screen, whether the visitor
 * followed a link or the site redirected; a change of the search or of what a page shows in place (a form that
 * becomes its confirmation, the profile asked above the booking button) is not. The page that the emailed link
 * opens is a screen; the mailbox is not.
 */
function recordScreens(page: Page, screens: string[]): void {
  page.on("framenavigated", (frame) => {
    if (frame !== page.mainFrame() || !frame.url().startsWith("http")) return;
    const path = new URL(frame.url()).pathname;
    if (screens.at(-1) !== path) screens.push(path);
  });
}

test("a first booking from a signed-out visit takes at most six screens", async ({ page }) => {
  const day = unusedDay();
  openTestDay("pedagogique", day);
  const email = `alix.${randomUUID()}@e2e.example`;
  const screens: string[] = [];
  recordScreens(page, screens);

  await page.goto("./");
  const card = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { level: 3, name: formatLongDate(day) }) });
  await card.getByRole("link", { name: /^Réserver le/u }).click();
  const main = page.getByRole("main");
  await main.getByRole("link", { name: "Se connecter pour réserver" }).click();
  await page.getByRole("link", { name: "Créer un compte" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Créer un compte" })).toBeVisible();
  await requestSignUp(page, email);

  // The emailed link opens in a new tab, and comes back to the service.
  const tab = await page.context().newPage();
  recordScreens(tab, screens);
  await tab.goto(await signUpLink(email));
  const service = tab.getByRole("main");
  await expect(service.getByRole("heading", { level: 1, name: formatLongDate(day) })).toBeVisible();
  await service.getByRole("textbox", { name: "Nom et prénom" }).fill("Alix Muller");
  await service.getByRole("radio", { name: "Élève" }).click();
  await service.getByRole("button", { name: "Continuer" }).click();
  await service.getByRole("button", { name: /^Réserver 1 place · 4,95\s€$/u }).click();
  await expect(service.getByRole("region", { name: "Vous avez réservé" })).toBeVisible();

  expect(new URL(tab.url()).pathname).toMatch(new RegExp(`/pedagogique/${day}$`, "u"));
  test.info().annotations.push({ type: "screens", description: screens.join(" → ") });
  expect(screens.length, screens.join(" → ")).toBeLessThanOrEqual(6);
});
