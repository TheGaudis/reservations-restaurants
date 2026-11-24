import { test as base, expect } from "@playwright/test";
import type { ConsoleMessage } from "@playwright/test";

import { TEST_NOW } from "@/test/clock";

/**
 * Fixtures of every E2E test:
 * 1. `isolation`: aborts every request that leaves 127.0.0.1 or localhost, and fails the test if there was one;
 * 2. `pageClock`: `page.clock.setFixedTime(fixedTime)`, TEST_NOW by default;
 * 3. `consoleLog`: the test fails on any console error or warning, and on any uncaught page error.
 */

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

interface NetworkLog {
  /** Requests aborted before leaving the machine. */
  blocked: string[];
}

interface ConsoleLog {
  /** Errors and warnings kept so far. */
  messages: string[];
  /** Accepts the console errors matching `pattern` in this test (a failure the scenario provokes). */
  allow: (pattern: RegExp) => void;
}

interface Fixtures {
  /** Frozen page time; null leaves the clock alone, for `page.clock.install()` before `goto`. */
  fixedTime: number | null;
  isolation: NetworkLog;
  pageClock: undefined;
  consoleLog: ConsoleLog;
}

function isLocal(url: string): boolean {
  return URL.canParse(url) && LOCAL_HOSTS.has(new URL(url).hostname);
}

// Chromium logs a failed resource with its URL: here, the 404 status of a deep link served by 404.html (GitHub Pages).
function isExpectedLoadFailure(message: ConsoleMessage): boolean {
  if (!message.text().startsWith("Failed to load resource")) return false;
  return (
    message.location().url === message.page()?.url() && message.text().includes("status of 404")
  );
}

export const test = base.extend<Fixtures>({
  // A service worker would answer requests that context.route() never sees.
  serviceWorkers: "block",
  fixedTime: [TEST_NOW, { option: true }],
  isolation: [
    async ({ context }, use) => {
      const log: NetworkLog = { blocked: [] };
      await context.route(
        (url) => !LOCAL_HOSTS.has(url.hostname),
        async (route) => {
          log.blocked.push(route.request().url());
          await route.abort("blockedbyclient");
        },
      );
      await use(log);
      expect(log.blocked, "requests that tried to leave the machine").toStrictEqual([]);
    },
    { auto: true },
  ],
  pageClock: [
    async ({ page, fixedTime }, use) => {
      if (fixedTime !== null) await page.clock.setFixedTime(fixedTime);
      await use(undefined);
    },
    { auto: true },
  ],
  consoleLog: [
    async ({ context }, use) => {
      const allowed: RegExp[] = [];
      const log: ConsoleLog = { messages: [], allow: (pattern) => allowed.push(pattern) };
      context.on("console", (message) => {
        if (message.type() !== "error" && message.type() !== "warning") return;
        if (isExpectedLoadFailure(message) || !isLocal(message.location().url)) return;
        log.messages.push(message.text());
      });
      context.on("weberror", (error) => log.messages.push(error.error().message));
      await use(log);
      const unexpected = log.messages.filter(
        (text) => !allowed.some((pattern) => pattern.test(text)),
      );
      expect(unexpected, "console errors and warnings").toStrictEqual([]);
    },
    { auto: true },
  ],
});

export { expect } from "@playwright/test";
