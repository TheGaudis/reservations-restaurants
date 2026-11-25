import { randomUUID } from "node:crypto";

import { createAccount, emailedCode, PASSWORD, signIn, submitSignUp } from "./backend";
import { expect, test } from "./fixtures";

// Sessions are checked against the real clock of the backend.
test.use({ fixedTime: null });

test("someone creates an account, confirms it, fills their profile, signs out and back in", async ({
  page,
}) => {
  const email = `camille.${randomUUID()}@e2e.example`;

  await page.goto("./");
  await page.getByRole("link", { name: "Se connecter" }).click();
  await page.getByRole("link", { name: "Créer un compte" }).click();
  // The sign-in page has the same two fields: wait for the new page before typing.
  await expect(page.getByRole("heading", { level: 1, name: "Créer un compte" })).toBeVisible();
  await submitSignUp(page, email);
  await expect(page.getByText(`Connecté avec ${email}.`)).toBeVisible();

  await page.getByRole("textbox", { name: "Nom et prénom" }).fill("Camille Martin");
  await page.getByRole("textbox", { name: "Classe ou service" }).fill("2 MHR");
  await page.getByRole("radio", { name: "Élève" }).click();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Profil enregistré.")).toBeVisible();

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Connexion requise" })).toBeVisible();

  await page.getByRole("navigation").getByRole("link", { name: "Se connecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Connexion" })).toBeVisible();
  await signIn(page, email, "not the password at all");
  await expect(page.getByText("Adresse ou mot de passe incorrect.")).toBeVisible();

  await signIn(page, email, PASSWORD);
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
  await page.getByRole("link", { name: "Mon compte" }).click();
  await expect(page.getByRole("textbox", { name: "Nom et prénom" })).toHaveValue("Camille Martin");
  await expect(page.getByRole("radio", { name: "Élève" })).toBeChecked();
});

test("the sign-up form refuses an address outside the school domains", async ({ page }) => {
  await page.goto("./sign-up");
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill("visitor@elsewhere.example");
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText(/Utilisez votre adresse de l'établissement/u)).toBeVisible();
});

test("someone who forgot their password asks for a link, sets a new one and signs in with it", async ({
  page,
}) => {
  const email = `sacha.${randomUUID()}@e2e.example`;
  const newPassword = "another horse battery staple";
  await createAccount(page, email);
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Connexion requise" })).toBeVisible();

  await page.getByRole("main").getByRole("link", { name: "Se connecter" }).click();
  await page.getByRole("link", { name: "Mot de passe oublié" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mot de passe oublié" })).toBeVisible();
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.getByRole("button", { name: "Recevoir le lien" }).click();
  await expect(page.getByText("Vérifiez votre boîte de réception.")).toBeVisible();

  await page.goto(`./reset-password/confirm?code=${await emailedCode(email, "reset-password")}`);
  await expect(page.getByRole("heading", { level: 1, name: "Nouveau mot de passe" })).toBeVisible();
  await page.getByRole("textbox", { name: "Nouveau mot de passe" }).fill(newPassword);
  await page.getByRole("button", { name: "Enregistrer et me connecter" }).click();
  // Signed in with the new password, on the home page.
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
  await page.getByRole("link", { name: "Mon compte" }).click();
  await expect(page.getByText(`Connecté avec ${email}.`)).toBeVisible();

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await page.getByRole("main").getByRole("link", { name: "Se connecter" }).click();
  await signIn(page, email, PASSWORD);
  await expect(page.getByText("Adresse ou mot de passe incorrect.")).toBeVisible();
  await signIn(page, email, newPassword);
  await expect(page.getByRole("heading", { level: 1, name: "Mon compte" })).toBeVisible();
});
