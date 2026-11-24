import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

import { expect, test } from "./fixtures";

// Sessions are checked against the real clock of the backend.
test.use({ fixedTime: null });

const PASSWORD = "correct horse battery staple";

/** The `code` of the link in the last email the backend kept for `to` (it has no Resend key and sends nothing). */
function emailedCode(to: string): string {
  const output = execFileSync(
    "pnpm",
    ["exec", "convex", "run", "email:lastKept", JSON.stringify({ to })],
    { encoding: "utf8", env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" } },
  );
  const email: unknown = JSON.parse(output);
  if (typeof email !== "object" || email === null || !("text" in email)) {
    throw new Error(`No email was kept for ${to}`);
  }
  const link = /^https?:\/\/\S+$/mu.exec(String(email.text))?.[0];
  const code = link === undefined ? null : new URL(link).searchParams.get("code");
  if (code === null) throw new Error(`The email kept for ${to} has no link`);
  return code;
}

test("someone creates an account, confirms it, fills their profile, signs out and back in", async ({
  page,
}) => {
  const email = `camille.${randomUUID()}@e2e.example`;

  await page.goto("./");
  await page.getByRole("link", { name: "Se connecter" }).click();
  await page.getByRole("link", { name: "Créer un compte" }).click();
  // The sign-in page has the same two fields: wait for the new page before typing.
  await expect(page.getByRole("heading", { level: 1, name: "Créer un compte" })).toBeVisible();
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText("Vérifiez votre boîte de réception.")).toBeVisible();

  // The link of the email, opened in the browser that asked for it.
  await page.goto(`./sign-up/confirm?code=${emailedCode(email)}`);
  await expect(page.getByRole("heading", { level: 1, name: "Mon compte" })).toBeVisible();
  await expect(page.getByText(`Connecté avec ${email}.`)).toBeVisible();

  await page.getByRole("textbox", { name: "Nom et prénom" }).fill("Camille Martin");
  await page.getByRole("textbox", { name: "Classe ou service" }).fill("2 MHR");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Profil enregistré.")).toBeVisible();

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Connexion requise" })).toBeVisible();

  await page.getByRole("navigation").getByRole("link", { name: "Se connecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Connexion" })).toBeVisible();
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill("not the password at all");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText("Adresse ou mot de passe incorrect.")).toBeVisible();

  await page.getByRole("textbox", { name: "Mot de passe" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
  await page.getByRole("link", { name: "Mon compte" }).click();
  await expect(page.getByRole("textbox", { name: "Nom et prénom" })).toHaveValue("Camille Martin");
});

test("the sign-up form refuses an address outside the school domains", async ({ page }) => {
  await page.goto("./sign-up");
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill("visitor@elsewhere.example");
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText(/Utilisez votre adresse de l'établissement/u)).toBeVisible();
});
