import { randomUUID } from "node:crypto";

import { formatLongDate } from "@/intl/dates";

import {
  createAccount,
  emailedCode,
  openTestDay,
  PASSWORD,
  requestSignUp,
  signIn,
  signUpLink,
  submitSignUp,
  unusedDay,
} from "./backend";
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
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();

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

test("someone who signs up from a service page comes back to it from the emailed link, opened in a new tab", async ({
  page,
}) => {
  const email = `noa.${randomUUID()}@e2e.example`;

  const day = unusedDay();
  openTestDay("pedagogique", day);
  const date = formatLongDate(day);
  await page.goto("./?restaurant=pedagogique");
  const service = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { level: 3, name: date }) });
  await service.getByRole("link", { name: /^Réserver le/u }).click();
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: date })).toBeVisible();
  const serviceUrl = page.url();

  await main.getByRole("link", { name: "Se connecter pour réserver" }).click();
  await page.getByRole("link", { name: "Créer un compte" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Créer un compte" })).toBeVisible();
  await requestSignUp(page, email);

  const tab = await page.context().newPage();
  await tab.goto(await signUpLink(email));
  await expect(tab).toHaveURL(serviceUrl);
  await expect(tab.getByRole("heading", { level: 1, name: date })).toBeVisible();
  await expect(tab.getByRole("link", { name: "Mon compte" })).toBeVisible();
});

test("the sign-up form refuses an address outside the school domains", async ({ page }) => {
  await page.goto("./sign-up");
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill("visitor@elsewhere.example");
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText(/Utilisez votre adresse de l'établissement/u)).toBeVisible();
});

test("someone who forgot their password asks for a link, sets a new one and lands back where they were", async ({
  page,
}) => {
  const email = `sacha.${randomUUID()}@e2e.example`;
  const newPassword = "another horse battery staple";
  await createAccount(page, email);
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();

  // A page that needs an account sends the visitor to sign in, and back.
  await page.goto("./me");
  await expect(page.getByRole("heading", { level: 1, name: "Connexion" })).toBeVisible();
  await page.getByRole("link", { name: "Mot de passe oublié" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mot de passe oublié" })).toBeVisible();
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.getByRole("button", { name: "Recevoir le lien" }).click();
  await expect(page.getByText("Vérifiez votre boîte de réception.")).toBeVisible();

  await page.goto(`./reset-password/confirm?code=${await emailedCode(email, "reset-password")}`);
  await expect(page.getByRole("heading", { level: 1, name: "Nouveau mot de passe" })).toBeVisible();
  await page.getByRole("textbox", { name: "Nouveau mot de passe" }).fill(newPassword);
  await page.getByRole("button", { name: "Enregistrer et me connecter" }).click();
  // Signed in with the new password, on the page that asked for it.
  await expect(page.getByText(`Connecté avec ${email}.`)).toBeVisible();

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await page.getByRole("navigation").getByRole("link", { name: "Se connecter" }).click();
  await signIn(page, email, PASSWORD);
  await expect(page.getByText("Adresse ou mot de passe incorrect.")).toBeVisible();
  await signIn(page, email, newPassword);
  await expect(page.getByRole("heading", { level: 1, name: "Réservations" })).toBeVisible();
});
