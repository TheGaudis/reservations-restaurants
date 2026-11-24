import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

import { expect, test } from "./fixtures";

// Sessions are checked against the real clock of the backend, and so is the closing time of a service.
test.use({ fixedTime: null });

const PASSWORD = "correct horse battery staple";

function convexRun(name: string, args: Record<string, unknown>): string {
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

test("an account signs in from a booking page, books, finds its booking, edits it and cancels it", async ({
  page,
}) => {
  // The backend keeps its data between runs: a new account each time, one seat, cancelled at the end.
  const email = `lea.${randomUUID()}@e2e.example`;

  await page.goto("./sign-up");
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText("Vérifiez votre boîte de réception.")).toBeVisible();
  await page.goto(`./sign-up/confirm?code=${emailedCode(email)}`);
  await expect(page.getByRole("heading", { level: 1, name: "Mon compte" })).toBeVisible();
  await expect(page.getByText("Vous n'avez aucune réservation à venir.")).toBeVisible();

  // The demo services are dated from the day the backend was first seeded and close at 10:00 on their day: on an
  // old backend a `user` is past the closing time. Staff book after it, so the flow never depends on the hour.
  convexRun("users:setRole", { email, role: "staff" });
  await expect(page.getByRole("link", { name: "Équipe" })).toBeVisible();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Connexion requise" })).toBeVisible();

  // The last menu service of the Restaurant Pédagogique that still has a seat.
  await page.goto("./?restaurant=pedagogique");
  const service = page
    .getByRole("article")
    .filter({ hasText: "Menu du jour" })
    .filter({ hasNotText: "Complet" })
    .last();
  const date = (await service.getByRole("heading", { level: 2 }).textContent()) ?? "";
  await service.getByRole("heading", { level: 2 }).getByRole("link").click();
  await page.getByRole("article").getByRole("link", { name: "Réserver" }).click();

  // A visitor is asked to sign in, and comes back to the booking page.
  await expect(page.getByRole("heading", { level: 1, name: "Connexion requise" })).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Se connecter" }).click();
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();

  // The profile has no name yet: the page sends to the account instead of showing the form.
  await expect(page.getByRole("heading", { level: 1, name: "Réserver" })).toBeVisible();
  const bookingUrl = page.url();
  await page.getByRole("link", { name: "Compléter mon profil" }).click();
  await page.getByRole("textbox", { name: "Nom et prénom" }).fill("Léa Schmitt");
  await page.getByRole("textbox", { name: "Classe ou service" }).fill("1 CAP");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Profil enregistré.")).toBeVisible();

  await page.goto(bookingUrl);
  const identity = page.getByRole("region", { name: "Réservation au nom de" });
  await expect(identity.getByText("Léa Schmitt")).toBeVisible();
  await expect(identity.getByText("1 CAP")).toBeVisible();
  await expect(identity.getByText(email)).toBeVisible();
  await page.getByRole("button", { name: "Augmenter : Élèves" }).click();
  await expect(page.getByText(/^1 couvert · Total : 4,95\s€$/u)).toBeVisible();
  await page.getByRole("button", { name: "Confirmer la réservation" }).click();
  await expect(page.getByText("Réservation enregistrée.")).toBeVisible();

  // Back on the service page, which now shows the booking.
  const card = page.getByRole("article");
  await expect(card.getByText(/^1 couvert — 4,95\s€$/u)).toBeVisible();
  await expect(card.getByRole("link", { name: "Réserver" })).toHaveCount(0);

  await page.getByRole("link", { name: "Mon compte" }).click();
  const bookings = page.getByRole("region", { name: "Mes réservations" });
  const row = bookings.getByRole("listitem").filter({ hasText: date });
  await expect(row.getByText("Restaurant Pédagogique")).toBeVisible();
  await expect(row.getByText(/^1 couvert — 4,95\s€$/u)).toBeVisible();
  await expect(row.getByText("Confirmée")).toBeVisible();

  await page.getByRole("link", { name: "Réservations des restaurants pédagogiques" }).click();
  const booked = page.getByRole("article").filter({ hasText: "Vous avez réservé" });
  await expect(booked).toHaveCount(1);
  await expect(booked.getByRole("heading", { level: 2 })).toHaveText(date, { ignoreCase: true });

  // Edit: one staff member more, and an observation.
  await booked.getByRole("heading", { level: 2 }).getByRole("link").click();
  await page.getByRole("link", { name: "Modifier ma réservation" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ma réservation" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: /^Élèves/u })).toHaveValue("1");
  await page.getByRole("button", { name: "Augmenter : Personnels" }).click();
  await page
    .getByRole("textbox", { name: "Observation (optionnel)" })
    .fill("Une allergie aux noix");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Réservation modifiée.")).toBeVisible();
  await expect(card.getByText(/^2 couverts — 11,05\s€$/u)).toBeVisible();

  // Cancel: two clicks, the first one arms the button.
  await page.getByRole("link", { name: "Modifier ma réservation" }).click();
  await expect(page.getByRole("textbox", { name: "Observation (optionnel)" })).toHaveValue(
    "Une allergie aux noix",
  );
  await page.getByRole("button", { name: "Annuler ma réservation" }).click();
  await page.getByRole("button", { name: "Confirmer l'annulation de ma réservation" }).click();
  await expect(page.getByText("Réservation annulée.")).toBeVisible();
  await expect(card.getByRole("link", { name: "Réserver" })).toBeVisible();

  await page.getByRole("link", { name: "Mon compte" }).click();
  await expect(row.getByText("Annulée")).toBeVisible();
  await expect(bookings.getByText("Vous n'avez aucune réservation à venir.")).toBeVisible();
});
