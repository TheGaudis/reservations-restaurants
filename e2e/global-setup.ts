import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

/** Domain of the addresses the E2E tests sign up with. */
const TEST_DOMAIN = "e2e.example";

/** How long a new backend may take to receive its first push. */
const PUSH_TIMEOUT_MS = 120_000;

function convex(...args: string[]): string {
  return execFileSync("pnpm", ["exec", "convex", ...args], {
    encoding: "utf8",
    env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

/** A variable of the backend, or the empty string when it is not set. */
function variable(name: string): string {
  try {
    return convex("env", "get", name);
  } catch {
    return "";
  }
}

function allowedDomains(): string[] {
  return variable("ALLOWED_EMAIL_DOMAINS")
    .split(",")
    .map((domain) => domain.trim())
    .filter((domain) => domain !== "");
}

/**
 * Fills the backend with the demo data, once its functions are there. The backend that `playwright.config.ts`
 * starts answers before `convex dev` has pushed them: on an empty `.convex` folder the first push lands a few
 * seconds later, and a variable set during it makes it start again. `seed:demo` adds nothing to a backend that
 * already has services.
 */
async function seedOncePushed(): Promise<void> {
  const deadline = Date.now() + PUSH_TIMEOUT_MS;
  for (;;) {
    try {
      convex("run", "seed:demo");
      return;
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await sleep(1000);
    }
  }
}

/** Removes the accounts and the far-future days that E2E tests created on this backend. */
function purgeTestData() {
  convex("run", "testing:purge");
}

/**
 * Runs once the backend started by `playwright.config.ts` answers: waits for its functions and the demo data, lets
 * the test domain sign up, on top of whatever the developer allowed on this backend, gives the backend an address
 * of the site when it has none (the tests read the code of an emailed link, never its host), and clears what an
 * interrupted run left. The function it returns runs after the last test.
 */
export default async function globalSetup() {
  await seedOncePushed();
  if (variable("SITE_URL") === "") {
    convex("env", "set", "SITE_URL", "http://localhost:5173/reservations-restaurants");
  }
  const domains = allowedDomains();
  if (!domains.includes(TEST_DOMAIN)) {
    convex("env", "set", "ALLOWED_EMAIL_DOMAINS", [...domains, TEST_DOMAIN].join(","));
  }
  // Several checkouts may run their E2E tests against the same backend at once: a purge would then delete the
  // accounts of the others. They set E2E_NO_PURGE and leave the cleaning to a later run.
  if (process.env["E2E_NO_PURGE"] !== undefined) return undefined;
  purgeTestData();
  return purgeTestData;
}
