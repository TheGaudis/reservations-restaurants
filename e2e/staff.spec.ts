import { execFileSync } from "node:child_process";
import { randomInt, randomUUID } from "node:crypto";

import { addDays } from "@/domain/dates";
import { formatLongDate } from "@/intl/dates";

import { expect, test } from "./fixtures";

// Sessions are checked against the real clock of the backend.
test.use({ fixedTime: null });

const PASSWORD = "correct horse battery staple";

function convexRun(name: string, args: Record<string, string>): string {
  return execFileSync("pnpm", ["exec", "convex", "run", name, JSON.stringify(args)], {
    encoding: "utf8",
    env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
  });
}

/** The `code` of the link in the last email the backend kept for `to` (it has no Resend key and sends nothing). */
function emailedCode(to: string): string {
  const email: unknown = JSON.parse(convexRun("email:lastKept", { to }));
  if (typeof email !== "object" || email === null || !("text" in email)) {
    throw new Error(`No email was kept for ${to}`);
  }
  const link = /^https?:\/\/\S+$/mu.exec(String(email.text))?.[0];
  const code = link === undefined ? null : new URL(link).searchParams.get("code");
  if (code === null) throw new Error(`The email kept for ${to} has no link`);
  return code;
}

// The backend keeps its data between runs and a restaurant opens once a day: each run takes a day of its own, far
// enough ahead to stay out of the screens people look at.
function unusedDay(): string {
  return addDays("3000-01-01", randomInt(2_000_000));
}

test("a staff member opens a day, lands on its staff page, and the day shows on the public page", async ({
  page,
}) => {
  const email = `staff.${randomUUID()}@e2e.example`;
  const day = unusedDay();
  const longDay = formatLongDate(day);

  await page.goto("./sign-up");
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText("Vérifiez votre boîte de réception.")).toBeVisible();
  await page.goto(`./sign-up/confirm?code=${emailedCode(email)}`);
  await expect(page.getByRole("heading", { level: 1, name: "Mon compte" })).toBeVisible();

  // A new account is a user: the staff area stays closed until an admin names it.
  const header = page.getByRole("navigation", { name: "Navigation principale" });
  await expect(header.getByRole("link", { name: "Équipe" })).toHaveCount(0);
  convexRun("users:setRole", { email, role: "staff" });
  await header.getByRole("link", { name: "Équipe" }).click();

  await page
    .getByRole("region", { name: "Restaurant Pédagogique" })
    .getByRole("link", { name: "Ouvrir un jour" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Ouvrir un jour" })).toBeVisible();
  await expect(page.getByText("4,95 €")).toBeVisible();

  // An empty form is refused field by field.
  await page.getByRole("button", { name: "Ouvrir ce jour" }).click();
  await expect(page.getByText("Indiquez le menu du jour.")).toBeVisible();
  await expect(page.getByText("Indiquez un nombre de couverts supérieur à 0.")).toBeVisible();

  // The day of the run, asked as a link from a calendar would.
  await page.goto(`./staff/pedagogique/open?date=${day}`);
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
  await expect(page.getByRole("heading", { level: 1, name: longDay })).toBeVisible();
  const main = page.getByRole("main");
  await expect(main.getByText("0 / 24 réservé")).toBeVisible();
  await expect(main.getByText("Suprême de volaille")).toBeVisible();
  await expect(main.getByText(`Le ${longDay} à 10:00`)).toBeVisible();
  await expect(main.getByText("4,95 €")).toBeVisible();

  // The same day cannot be opened twice.
  await page.goto(`./staff/pedagogique/open?date=${day}`);
  await page.getByRole("textbox", { name: "Menu du jour" }).fill("Autre menu");
  await page.getByRole("textbox", { name: "Nombre de couverts disponibles" }).fill("10");
  await page.getByRole("button", { name: "Ouvrir ce jour" }).click();
  await expect(
    page.getByText("Ce restaurant a déjà un service ce jour-là. Choisissez un autre jour."),
  ).toBeVisible();

  await page.goto(`./staff/pedagogique/${day}`);
  await page.getByRole("link", { name: "Voir la page publique" }).click();
  await expect(page).toHaveURL(new RegExp(`/pedagogique/${day}$`, "u"));
  const card = page.getByRole("article");
  await expect(card.getByRole("heading", { name: longDay })).toBeVisible();
  await expect(card.getByText("Automne")).toBeVisible();
  await expect(card.getByText(/Suprême de volaille/u)).toBeVisible();
});
