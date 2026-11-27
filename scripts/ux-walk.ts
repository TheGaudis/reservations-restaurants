/// <reference types="node" />
// Walks every screen of the site as a visitor, a user, a staff member and an admin, at phone and desktop width, against the
// local backend, and saves into ux-walk/ a screenshot of each and the list of its actions (links and buttons, by
// accessible name): what a UX pass reads before deciding. Serves dist/ as GitHub Pages does: run `pnpm build` first.
//
// The two accounts are kept from a walk to the next (the E2E purge removes them); the staff account is made admin
// for the admin screens, then staff again; each walk opens a day of its own
// in a far century, so the user sees a service before and after booking it.
import { execFileSync, spawn } from "node:child_process";
import { randomInt } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { chromium } from "playwright";
import type { Browser, Page } from "playwright";

import { addDays, mondayOf } from "../src/domain/dates.ts";

const OUT_DIR = "ux-walk";
const PORT = Number(process.env["UX_WALK_PORT"] ?? 4312);
const BASE_URL = `http://127.0.0.1:${PORT}/reservations-restaurants/`;
const PASSWORD = "correct horse battery staple";
/** The E2E tests let this domain sign up, and remove its accounts after their run. */
const TEST_DOMAIN = "e2e.example";

const WIDTHS = [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 900 },
] as const;

type Persona = "visitor" | "user" | "staff" | "admin";

interface Screen {
  persona: Persona;
  name: string;
  url: string;
  actions: string[];
  files: string[];
}

const screens: Screen[] = [];

function convex(...args: string[]): string {
  return execFileSync("pnpm", ["exec", "convex", ...args], {
    encoding: "utf8",
    env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function allowTestDomain(): void {
  let domains: string[] = [];
  try {
    domains = convex("env", "get", "ALLOWED_EMAIL_DOMAINS")
      .split(",")
      .map((domain) => domain.trim())
      .filter((domain) => domain !== "");
  } catch {
    // Unset: only the test domain.
  }
  if (!domains.includes(TEST_DOMAIN)) {
    convex("env", "set", "ALLOWED_EMAIL_DOMAINS", [...domains, TEST_DOMAIN].join(","));
  }
}

/** The links and buttons of the page, by accessible name, in document order. */
async function actionsOf(page: Page): Promise<string[]> {
  const snapshot = await page.locator("body").ariaSnapshot();
  const actions: string[] = [];
  for (const line of snapshot.split("\n")) {
    const match = /^\s*- (link|button)(?: "((?:[^"\\]|\\.)*)")?/u.exec(line);
    if (match !== null) actions.push(`${match[1]} « ${match[2] ?? ""} »`);
  }
  return actions;
}

/**
 * Saves the page as it is now at both widths, under `persona/NN-name`. `before` runs at each width before the
 * screenshot: a state that does not last, such as an armed confirmation.
 */
async function capture(
  page: Page,
  persona: Persona,
  name: string,
  before?: () => Promise<void>,
): Promise<void> {
  const index = String(screens.filter((screen) => screen.persona === persona).length + 1).padStart(
    2,
    "0",
  );
  const files: string[] = [];
  let actions: string[] = [];
  for (const size of WIDTHS) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.waitForLoadState("networkidle");
    if (before !== undefined) await before();
    const file = join(persona, `${index}-${name}-${size.name}.png`);
    await page.screenshot({ path: join(OUT_DIR, file), fullPage: true, animations: "disabled" });
    files.push(file);
    // The phone layout names its actions as a phone shows them.
    if (size.name === "phone") actions = await actionsOf(page);
  }
  screens.push({ persona, name, url: new URL(page.url()).pathname, actions, files });
  console.log(`${persona} ${index} ${name}`);
}

async function visit(page: Page, persona: Persona, name: string, path: string): Promise<void> {
  await page.goto(new URL(path, BASE_URL).href);
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  await capture(page, persona, name);
}

/** The code of the last sign-up link the backend kept for `email`. */
async function signUpCode(email: string): Promise<string> {
  for (let attempt = 0; attempt < 30; attempt++) {
    const kept: unknown = JSON.parse(
      convex("run", "email:lastKept", JSON.stringify({ to: email, containing: "/sign-up/" })),
    );
    if (typeof kept === "object" && kept !== null && "text" in kept) {
      const link = /^https?:\/\/\S+$/mu.exec(String(kept.text))?.[0];
      if (link !== undefined && link.includes("/sign-up/")) {
        const code = new URL(link).searchParams.get("code");
        if (code !== null) return code;
      }
    }
    await sleep(500);
  }
  throw new Error(`No sign-up email was kept for ${email}`);
}

/** Signs `email` in, creating its account first if the backend does not know it. */
async function signInOrUp(page: Page, email: string): Promise<void> {
  await page.goto(new URL("sign-in", BASE_URL).href);
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
  const signedIn = page.getByRole("link", { name: "Mon compte" });
  const refused = page.getByText("Adresse ou mot de passe incorrect.");
  await signedIn.or(refused).first().waitFor();
  if (await signedIn.isVisible()) return;

  await page.goto(new URL("sign-up", BASE_URL).href);
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await page.getByText("Vérifiez votre boîte de réception.").waitFor();
  await page.goto(new URL(`sign-up/confirm?code=${await signUpCode(email)}`, BASE_URL).href);
  await signedIn.waitFor();
}

async function walkVisitor(browser: Browser, day: string, takeaway: string): Promise<void> {
  const page = await browser.newPage();
  await visit(page, "visitor", "home", "./");
  await visit(page, "visitor", "service", `./pedagogique/${day}`);
  await visit(page, "visitor", "takeaway-day", `./aristide/${takeaway}`);
  await visit(page, "visitor", "day-without-service", `./aristide/${day}`);
  await visit(page, "visitor", "sign-in", "./sign-in");
  await visit(page, "visitor", "sign-up", "./sign-up");
  await visit(page, "visitor", "reset-password", "./reset-password");
  await visit(page, "visitor", "account-asks-sign-in", "./me");
  await visit(page, "visitor", "staff-asks-sign-in", "./staff");
  await visit(page, "visitor", "not-found", "./unknown/path");
  await page.close();
}

async function walkUser(browser: Browser, day: string, takeaway: string): Promise<void> {
  const page = await browser.newPage();
  await signInOrUp(page, `ux-walk.user@${TEST_DOMAIN}`);
  await visit(page, "user", "home", "./");
  await visit(page, "user", "service", `./pedagogique/${day}`);
  const main = page.getByRole("main");
  // A first booking asks for the profile in place.
  if (await main.getByRole("button", { name: "Continuer" }).isVisible()) {
    await main.getByRole("textbox", { name: "Nom et prénom" }).fill("Camille Martin");
    await main.getByRole("radio", { name: "Élève" }).click();
    await main.getByRole("button", { name: "Continuer" }).click();
    await capture(page, "user", "service-profile-filled");
  }
  await main.getByRole("button", { name: /^Réserver 1 place/u }).click();
  await main.getByRole("region", { name: "Vous avez réservé" }).waitFor();
  await capture(page, "user", "service-booked");
  await main.getByRole("button", { name: "Modifier" }).click();
  await capture(page, "user", "service-booking-edit");
  await visit(page, "user", "home-with-booking", "./");
  await order(page, takeaway);
  await visit(page, "user", "account", "./me");
  await visit(page, "user", "staff-refused", "./staff");
  await page.close();
}

/** Orders on the takeaway day of the walk: two lasagne with fries, one with salad; then the order and its change. */
async function order(page: Page, takeaway: string): Promise<void> {
  const main = page.getByRole("main");
  await visit(page, "user", "takeaway-day", `./aristide/${takeaway}`);
  await main.getByRole("link", { name: "Commander" }).click();
  await main.getByRole("heading", { level: 1, name: "Commander" }).waitFor();
  await capture(page, "user", "order");
  const more = main.getByRole("button", { name: "Ajouter une portion : Lasagnes maison" });
  await more.click();
  await more.click();
  await main.getByRole("radio", { name: "Frites" }).click();
  await capture(page, "user", "order-with-options");
  await main
    .getByRole("button", { name: "Ajouter des Lasagnes maison avec d'autres choix" })
    .click();
  await main.getByRole("radio", { name: "Salade verte" }).nth(1).click();
  await main.getByRole("button", { name: "Ajouter une portion : Bowl végétarien" }).click();
  await capture(page, "user", "order-two-lines");
  await main.getByRole("button", { name: /^Commander · / }).click();
  await main.getByRole("region", { name: "Vous avez commandé" }).waitFor();
  await capture(page, "user", "takeaway-ordered");
  await main.getByRole("link", { name: "Modifier la commande" }).click();
  await main.getByRole("heading", { level: 1, name: "Modifier ma commande" }).waitFor();
  await capture(page, "user", "order-edit");
  await visit(page, "user", "home-with-order", "./");
}

async function walkStaff(browser: Browser, day: string): Promise<void> {
  const page = await browser.newPage();
  const email = `ux-walk.staff@${TEST_DOMAIN}`;
  await signInOrUp(page, email);
  convex("run", "users:setRole", JSON.stringify({ email, role: "staff" }));
  await visit(page, "staff", "planning", "./staff");
  await visit(page, "staff", "open-day", "./staff/open?restaurant=pedagogique");
  await severalDays(page, addDays(day, 14));
  await visit(page, "staff", "service", `./staff/pedagogique/${day}`);
  await addBookings(page, day);
  await visit(page, "staff", "print", `./staff/pedagogique/${day}/print`);
  // The sheets as Chromium prints them.
  await page.emulateMedia({ media: "print" });
  await page.pdf({ path: join(OUT_DIR, "staff", "print.pdf"), preferCSSPageSize: true });
  // And the page in print media at the width of A4, to look at without a PDF reader.
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.screenshot({ path: join(OUT_DIR, "staff", "print-media.png"), fullPage: true });
  await page.emulateMedia({ media: null });
  await visit(page, "staff", "edit-service", `./staff/pedagogique/${day}/edit`);
  await visit(page, "staff", "day-without-service", `./staff/aristide/${day}`);
  await menuDraft(page, addDays(day, 2));
  await openTakeawayDay(page, day);
  await browseDays(page, day);
  await visit(page, "staff", "planning-with-drafts", "./staff");
  await followedDays(page, day);
  await visit(page, "staff", "public-service", `./pedagogique/${day}`);
  await visit(page, "staff", "users", "./staff/users");
  await visit(page, "staff", "restaurants", "./staff/restaurants");
  // Last: the day of the walk is cancelled.
  await visit(page, "staff", "cancel-service", `./staff/pedagogique/${day}/cancel`);
  await page.getByRole("main").getByRole("button", { name: "Annuler le service" }).click();
  await page.waitForURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));
  await page.getByText("Ce service est annulé.").waitFor();
  await capture(page, "staff", "service-cancelled");
  await visit(page, "staff", "public-service-cancelled", `./pedagogique/${day}`);
  await page.close();
}

/** The staff account of the walk made admin for the admin screens and the tabs, then staff again. */
async function walkAdmin(browser: Browser, day: string): Promise<void> {
  const page = await browser.newPage();
  const email = `ux-walk.staff@${TEST_DOMAIN}`;
  await signInOrUp(page, email);
  convex("run", "users:setRole", JSON.stringify({ email, role: "admin" }));
  try {
    await visit(page, "admin", "planning", "./staff");
    await visit(page, "admin", "day", `./staff/pedagogique/${day}`);
    await visit(page, "admin", "edit-service", `./staff/pedagogique/${day}/edit`);
    await visit(page, "admin", "open-day", "./staff/open");
    await visit(page, "admin", "users", "./staff/users");
    const main = page.getByRole("main");
    await main.getByRole("searchbox", { name: "Rechercher un compte" }).fill("ux-walk");
    await capture(page, "admin", "users-searched");
    await main
      .getByRole("button", { name: /^Changer le rôle : /u })
      .first()
      .click();
    await main.getByRole("radio", { name: "Équipe" }).first().click();
    await capture(page, "admin", "users-role-change");
    await visit(page, "admin", "restaurants", "./staff/restaurants");
  } finally {
    convex("run", "users:setRole", JSON.stringify({ email, role: "staff" }));
  }
  await page.close();
}

/** The user again, once staff cancelled the day they booked. */
async function walkUserAfterCancel(browser: Browser, day: string): Promise<void> {
  const page = await browser.newPage();
  await signInOrUp(page, `ux-walk.user@${TEST_DOMAIN}`);
  await visit(page, "user", "service-cancelled", `./pedagogique/${day}`);
  await visit(page, "user", "account-service-cancelled", "./me");
  await page.close();
}

/** Adds a booking by hand, looks for an account, changes a booking and arms the cancellation of one. */
async function addBookings(page: Page, day: string): Promise<void> {
  const main = page.getByRole("main");
  await main.getByRole("link", { name: "Ajouter une réservation" }).click();
  await main.getByRole("heading", { level: 1, name: "Ajouter une réservation" }).waitFor();
  await capture(page, "staff", "add-booking");
  // The user of the walk, found by name.
  await main.getByRole("textbox", { name: "Nom et prénom" }).fill("Camille");
  await main.getByRole("region", { name: "Comptes correspondants" }).waitFor();
  await capture(page, "staff", "add-booking-accounts");
  await main
    .getByRole("button", { name: /^Réserver pour le compte de/u })
    .first()
    .click();
  await capture(page, "staff", "add-booking-account-picked");
  await main.getByRole("button", { name: "Saisir un nom à la place" }).click();
  await main.getByRole("textbox", { name: "Nom et prénom" }).fill("Zoé Petit");
  await main.getByRole("textbox", { name: "Classe ou service (facultatif)" }).fill("1 CAP");
  await main.getByRole("button", { name: "Augmenter : Élèves" }).click();
  await main.getByRole("button", { name: "Augmenter : Extérieurs" }).click();
  await main.getByRole("textbox", { name: "Remarque (facultatif)" }).fill("Sans gluten");
  await main.getByRole("button", { name: "Ajouter la réservation" }).click();
  await page.waitForURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));
  await main.getByText("Zoé Petit").waitFor();
  await capture(page, "staff", "service-with-bookings");
  await main.getByRole("link", { name: "Modifier la réservation de Zoé Petit" }).click();
  await main.getByRole("heading", { level: 1, name: "Modifier une réservation" }).waitFor();
  await capture(page, "staff", "edit-booking");
  await page.goto(new URL(`staff/pedagogique/${day}`, BASE_URL).href);
  await main.getByText("Zoé Petit").waitFor();
  // The armed confirmation lasts 4 s: armed again at each width.
  await capture(page, "staff", "service-cancel-booking", async () => {
    const armed = main.getByRole("button", { name: "Annuler la réservation de Zoé Petit ?" });
    if (!(await armed.isVisible())) {
      await main
        .getByRole("listitem")
        .filter({ hasText: "Zoé Petit" })
        .getByRole("button", { name: "Annuler" })
        .click();
    }
  });
}

/**
 * The form « Nouveau jour » with three days of Aristide picked from `from` on, in its month, not sent: the list
 * under the calendar and the button that counts them.
 */
async function severalDays(page: Page, from: string): Promise<void> {
  const main = page.getByRole("main");
  await page.goto(new URL(`staff/open?restaurant=aristide&date=${from}`, BASE_URL).href);
  const step = from.slice(0, 7) === addDays(from, 2).slice(0, 7) ? 1 : -1;
  await main.locator(`button[data-iso="${addDays(from, step)}"]`).click();
  await main.locator(`button[data-iso="${addDays(from, 2 * step)}"]`).click();
  await main.getByRole("button", { name: "Créer 3 brouillons" }).waitFor();
  await capture(page, "staff", "open-several-days");
}

/**
 * Creates a menu draft of the Restaurant Pédagogique on `day`, fills it in from its edit page and publishes it, then
 * turns it back into a draft and publishes it again. Another day is left as a draft for the strip.
 */
async function menuDraft(page: Page, day: string): Promise<void> {
  const main = page.getByRole("main");
  const draft = main.getByRole("region", { name: "Brouillon : invisible pour les usagers" });
  await page.goto(new URL(`staff/open?restaurant=pedagogique&date=${day}`, BASE_URL).href);
  await main.getByRole("button", { name: "Créer le brouillon" }).click();
  await page.waitForURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));
  await draft.waitFor();
  await capture(page, "staff", "menu-draft");
  await main.getByRole("link", { name: "Modifier le service" }).click();
  await main.getByRole("heading", { level: 1, name: "Modifier le service" }).waitFor();
  await capture(page, "staff", "menu-draft-edit");
  await main.getByRole("textbox", { name: "Menu du jour" }).fill("Burrata, osso buco, tiramisu");
  await main.getByRole("textbox", { name: "Nombre de couverts disponibles" }).fill("24");
  await main.getByRole("button", { name: "Enregistrer" }).click();
  await page.waitForURL(new RegExp(`/staff/pedagogique/${day}$`, "u"));
  await draft.getByText("Il est prêt", { exact: false }).waitFor();
  await capture(page, "staff", "menu-draft-ready");
  await draft.getByRole("button", { name: "Publier" }).click();
  await main.getByRole("button", { name: "Repasser en brouillon" }).waitFor();
  await capture(page, "staff", "menu-published-nobody-booked");
  // A draft left for the strip and for its public page.
  const left = addDays(day, 1);
  await page.goto(new URL(`staff/open?restaurant=pedagogique&date=${left}`, BASE_URL).href);
  await main.getByRole("button", { name: "Créer le brouillon" }).click();
  await page.waitForURL(new RegExp(`/staff/pedagogique/${left}$`, "u"));
  await draft.waitFor();
  await visit(page, "staff", "add-booking-on-draft", `./staff/pedagogique/${left}/add`);
  await visit(page, "staff", "public-page-of-draft", `./pedagogique/${left}`);
}

/**
 * The planning, as a list and as a month, around today and around the day of the walk, where both restaurants are now
 * open; then the strip of that day, the two restaurants in one card.
 */
async function browseDays(page: Page, day: string): Promise<void> {
  await visit(page, "staff", "planning-list", "./staff");
  await visit(page, "staff", "planning-month", "./staff?view=month");
  await visit(page, "staff", "planning-list-both-restaurants", `./staff?from=${mondayOf(day)}`);
  await visit(page, "staff", "planning-month-both-restaurants", `./staff?view=month&on=${day}`);
  await visit(page, "staff", "day-of-both-restaurants", `./staff/pedagogique/${day}`);
  await visit(
    page,
    "staff",
    "day-of-both-restaurants-month-view",
    `./staff/aristide/${day}?view=month`,
  );
}

/**
 * Follows the day of the walk, which the test helper opened without opener, adds a colleague to it, then lists the
 * followed days and the days of one restaurant. The colleague is a staff account nobody signs in to.
 */
async function followedDays(page: Page, day: string): Promise<void> {
  const colleague = "Florian Durand";
  convex(
    "run",
    "testing:addAccount",
    JSON.stringify({ email: `ux-walk.florian@${TEST_DOMAIN}`, name: colleague, role: "staff" }),
  );
  const main = page.getByRole("main");
  await page.goto(new URL(`staff/pedagogique/${day}`, BASE_URL).href);
  await main.getByRole("button", { name: "Suivre ce jour" }).click();
  await main.getByRole("button", { name: "Ne plus suivre" }).waitFor();
  await main.getByText("Ajouter ou retirer un collègue").click();
  await main.getByRole("button", { name: `Ajouter ${colleague} au suivi du jour` }).click();
  await main.getByRole("button", { name: `Retirer ${colleague} du suivi du jour` }).waitFor();
  await capture(page, "staff", "followed-day-colleague-added");
  await visit(page, "staff", "my-days", "./staff?days=mine");
  await visit(page, "staff", "days-of-a-restaurant", "./staff?at=aristide");
  await visit(
    page,
    "staff",
    "day-ignores-planning-filters",
    `./staff/aristide/${day}?days=mine&at=pedagogique`,
  );
}

/**
 * Creates a takeaway draft of Aristide on `day`, looks at the earlier days whose items it could copy, adds two items,
 * one with an option, opens one to change it, and publishes the day.
 */
async function openTakeawayDay(page: Page, day: string): Promise<void> {
  const main = page.getByRole("main");
  await page.goto(new URL(`staff/open?restaurant=aristide&date=${day}`, BASE_URL).href);
  await main.getByRole("radio", { name: "Plats à emporter" }).click();
  await capture(page, "staff", "open-takeaway-day");
  await main.getByRole("button", { name: "Créer le brouillon" }).click();
  await page.waitForURL(new RegExp(`/staff/aristide/${day}$`, "u"));
  await main.getByText("Aucun plat pour le moment", { exact: false }).waitFor();
  await capture(page, "staff", "takeaway-draft-empty");
  await visit(page, "staff", "copy-items", `./staff/aristide/${day}/items/copy`);
  await page.goto(new URL(`staff/aristide/${day}`, BASE_URL).href);
  await main.getByRole("link", { name: "Ajouter un plat" }).click();
  await main.getByRole("heading", { level: 1, name: "Ajouter un plat" }).waitFor();
  await main.getByRole("textbox", { name: "Nom du plat" }).fill("Lasagnes maison");
  await main.getByRole("textbox", { name: "Prix d'une portion" }).fill("4,50");
  await main.getByRole("textbox", { name: "Quantité préparée" }).fill("12");
  await main.getByRole("button", { name: "Ajouter une option" }).click();
  await main.getByRole("textbox", { name: "Nom de l'option" }).fill("Garniture");
  await main.getByRole("textbox", { name: "Choix 1" }).fill("Frites");
  await main.getByRole("textbox", { name: "Choix 2" }).fill("Salade verte");
  await capture(page, "staff", "add-item");
  await main.getByRole("button", { name: "Ajouter le plat" }).click();
  await page.waitForURL(new RegExp(`/staff/aristide/${day}$`, "u"));
  await main.getByRole("link", { name: "Ajouter un plat" }).click();
  await main.getByRole("textbox", { name: "Nom du plat" }).fill("Cookie aux noix");
  await main.getByRole("textbox", { name: "Prix d'une portion" }).fill("1,50");
  await main.getByRole("textbox", { name: "Quantité préparée" }).fill("20");
  await main.getByRole("button", { name: "Ajouter le plat" }).click();
  await page.waitForURL(new RegExp(`/staff/aristide/${day}$`, "u"));
  await main.getByText("Cookie aux noix").waitFor();
  await capture(page, "staff", "takeaway-draft");
  await main.getByRole("link", { name: "Modifier Lasagnes maison" }).click();
  await main.getByRole("heading", { level: 1, name: "Modifier un plat" }).waitFor();
  await capture(page, "staff", "edit-item");
  await page.goto(new URL(`staff/aristide/${day}`, BASE_URL).href);
  await main.getByRole("button", { name: "Publier" }).click();
  await main.getByRole("region", { name: "Commandes" }).waitFor();
  await capture(page, "staff", "takeaway-day");
  await addOrder(page, day);
  await visit(page, "staff", "edit-takeaway-day", `./staff/aristide/${day}/edit`);
  await visit(page, "staff", "public-takeaway-day", `./aristide/${day}`);
}

/** Adds an order by hand on the takeaway day, opens it to change it, and prints the two sheets. */
async function addOrder(page: Page, day: string): Promise<void> {
  const main = page.getByRole("main");
  await page.goto(new URL(`staff/aristide/${day}`, BASE_URL).href);
  await main.getByRole("link", { name: "Ajouter une commande" }).click();
  await main.getByRole("heading", { level: 1, name: "Ajouter une commande" }).waitFor();
  await main.getByRole("textbox", { name: "Nom et prénom" }).fill("Zoé Petit");
  const more = main.getByRole("button", { name: "Ajouter une portion : Lasagnes maison" });
  await more.click();
  await more.click();
  await main.getByRole("radio", { name: "Frites" }).click();
  await main.getByRole("button", { name: "Ajouter une portion : Cookie aux noix" }).click();
  await main.getByRole("textbox", { name: "Remarque (facultatif)" }).fill("Sans gluten");
  await capture(page, "staff", "add-order");
  await main.getByRole("button", { name: /^Ajouter la commande/u }).click();
  await page.waitForURL(new RegExp(`/staff/aristide/${day}$`, "u"));
  await main.getByText("Zoé Petit").first().waitFor();
  await capture(page, "staff", "takeaway-day-with-orders");
  await main.getByRole("link", { name: "Modifier la commande de Zoé Petit" }).click();
  await main.getByRole("heading", { level: 1, name: "Modifier une commande" }).waitFor();
  await capture(page, "staff", "edit-order");
  await visit(page, "staff", "print-takeaway", `./staff/aristide/${day}/print`);
  await page.emulateMedia({ media: "print" });
  await page.pdf({ path: join(OUT_DIR, "staff", "print-takeaway.pdf"), preferCSSPageSize: true });
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.screenshot({
    path: join(OUT_DIR, "staff", "print-takeaway-media.png"),
    fullPage: true,
  });
  await page.emulateMedia({ media: null });
}

function writeIndex(): void {
  const lines = ["# UX walk", ""];
  for (const screen of screens) {
    lines.push(`## ${screen.persona}: ${screen.name}`, "", `\`${screen.url}\``, "");
    for (const file of screen.files) lines.push(`- ${file}`);
    lines.push("", ...screen.actions.map((action) => `- ${action}`), "");
  }
  writeFileSync(join(OUT_DIR, "index.md"), lines.join("\n"));
}

async function waitForSite(): Promise<void> {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch(BASE_URL)).ok) return;
    } catch {
      // Not listening yet.
    }
    await sleep(100);
  }
  throw new Error(`Nothing answers at ${BASE_URL}`);
}

rmSync(OUT_DIR, { recursive: true, force: true });
for (const persona of ["visitor", "user", "staff", "admin"])
  mkdirSync(join(OUT_DIR, persona), { recursive: true });

allowTestDomain();
// A day of its own, in the century that the E2E purge clears.
const day = addDays("2900-01-01", randomInt(36_000));
convex("run", "testing:openDay", JSON.stringify({ restaurant: "pedagogique", date: day }));
// The day after, a takeaway day of Aristide that the user orders on.
const takeaway = addDays(day, 1);
convex(
  "run",
  "testing:openDay",
  JSON.stringify({ restaurant: "aristide", date: takeaway, mode: "items" }),
);

const server = spawn("node", ["scripts/serve-pages.ts", "--root", "dist", "--port", String(PORT)], {
  stdio: "ignore",
});
const executablePath = process.env["PLAYWRIGHT_CHROMIUM_EXECUTABLE"];
const browser = await chromium.launch(executablePath === undefined ? {} : { executablePath });
try {
  await waitForSite();
  await walkVisitor(browser, day, takeaway);
  await walkUser(browser, day, takeaway);
  await walkStaff(browser, day);
  await walkUserAfterCancel(browser, day);
  await walkAdmin(browser, day);
  writeIndex();
  console.log(`${screens.length} screens in ${OUT_DIR}/, listed in ${OUT_DIR}/index.md`);
} finally {
  await browser.close();
  server.kill();
}
