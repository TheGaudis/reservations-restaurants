import { execFileSync } from "node:child_process";

/** Domain of the addresses the E2E tests sign up with. */
const TEST_DOMAIN = "e2e.example";

function convex(...args: string[]): string {
  return execFileSync("pnpm", ["exec", "convex", ...args], {
    encoding: "utf8",
    env: { ...process.env, CONVEX_AGENT_MODE: "anonymous" },
  }).trim();
}

function allowedDomains(): string[] {
  try {
    return convex("env", "get", "ALLOWED_EMAIL_DOMAINS")
      .split(",")
      .map((domain) => domain.trim())
      .filter((domain) => domain !== "");
  } catch {
    return []; // not set yet
  }
}

/** Removes the accounts and the far-future days that E2E tests created on this backend. */
function purgeTestData() {
  convex("run", "testing:purge");
}

/**
 * Runs once the backend started by `playwright.config.ts` answers: lets the test domain sign up, on top of whatever
 * the developer allowed on this backend, and clears what an interrupted run left. The function it returns runs
 * after the last test.
 */
export default function globalSetup() {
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
