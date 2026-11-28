import { execFileSync } from "node:child_process";
import { randomInt } from "node:crypto";

import type { Page } from "@playwright/test";

import { addDays } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";

import { expect } from "./fixtures";

/** Password of the accounts the tests create. */
export const PASSWORD = "correct horse battery staple";

/** Runs a function of the local backend, internal ones included, and returns what it printed. */
export function convexRun(name: string, args: Record<string, unknown>): string {
  return execFileSync("pnpm", ["exec", "convex", "run", name, JSON.stringify(args)], {
    encoding: "utf8",
    env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
  });
}

/** A variable of the local backend. */
export function backendVariable(name: string): string {
  return execFileSync("pnpm", ["exec", "convex", "env", "get", name], {
    encoding: "utf8",
    env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
  }).trim();
}

/**
 * A day no other test uses. The backend keeps its data between runs, tests run in parallel and a restaurant opens
 * once a day: each test takes a day of its own, far enough ahead to stay out of the screens people look at, and in
 * the century that `testing:purge` clears.
 */
export function unusedDay(): IsoDate {
  return addDays("3000-01-01", randomInt(2_000_000));
}

/**
 * Opens `date` at `restaurant`, bookings closing at 10:00 on the day, without a staff account: a menu and 20 seats,
 * or with `items` the takeaway day of the demo (lasagne with a filling, 12 left; a bowl with ingredients to leave
 * out, 2 left; cookies, 20 left).
 */
export function openTestDay(restaurant: string, date: IsoDate, mode?: "items"): void {
  convexRun(
    "testing:openDay",
    mode === undefined ? { restaurant, date } : { restaurant, date, mode },
  );
}

/**
 * The link to `page` of the last email the backend kept for `to` (it has no Resend key and sends nothing), if any.
 * Emails about bookings are kept for the same address: only an email that links to `page` counts.
 */
function emailedLink(to: string, page: string): URL | null {
  const email: unknown = JSON.parse(convexRun("email:lastKept", { to, containing: `/${page}/` }));
  if (typeof email !== "object" || email === null || !("text" in email)) return null;
  const link = /^https?:\/\/\S+$/mu.exec(String(email.text))?.[0];
  return link === undefined ? null : new URL(link);
}

/**
 * The `code` of the link the backend emailed to `to` for `page` of the site. The email is written a moment after
 * the form says it was sent, and an older one may still be the last: this waits for the link to `page`.
 */
export async function emailedCode(to: string, page: "sign-up" | "reset-password"): Promise<string> {
  let code: string | null = null;
  await expect
    .poll(
      () => {
        const link = emailedLink(to, page);
        if (link === null || !link.pathname.includes(`/${page}/`)) return null;
        code = link.searchParams.get("code");
        return code;
      },
      { message: `the ${page} email kept for ${to}` },
    )
    .not.toBeNull();
  if (code === null) throw new Error(`No ${page} email was kept for ${to}`);
  return code;
}

/** From the sign-up page: creates the account of `email`; the backend emails the link that confirms it. */
export async function requestSignUp(page: Page, email: string): Promise<void> {
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(PASSWORD);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText("Vérifiez votre boîte de réception.")).toBeVisible();
}

/** The page of the link emailed to `email` to confirm its account. */
export async function signUpLink(email: string): Promise<string> {
  return `./sign-up/confirm?code=${await emailedCode(email, "sign-up")}`;
}

/** From the sign-up page: creates the account of `email` and opens the emailed link, which signs it in. */
export async function submitSignUp(page: Page, email: string): Promise<void> {
  await requestSignUp(page, email);
  // The link of the email, opened in the browser that asked for it.
  await page.goto(await signUpLink(email));
}

/** A new signed-in account for `email`, on its account page. */
export async function createAccount(page: Page, email: string): Promise<void> {
  await page.goto("./sign-up");
  await submitSignUp(page, email);
  await expect(page.getByRole("heading", { level: 1, name: "Mon compte" })).toBeVisible();
}

/** From the sign-in page. */
export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.getByRole("textbox", { name: "Adresse e-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
}
