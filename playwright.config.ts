/// <reference types="node" />
import { defineConfig, devices } from "@playwright/test";

// Cloud sessions: the preinstalled Chromium does not match Playwright's revision, hence the explicit path.
const executablePath = process.env["PLAYWRIGHT_CHROMIUM_EXECUTABLE"];
// Default port of `pnpm serve`; sessions running in parallel set their own.
const port = Number(process.env["E2E_REACT_PORT"] ?? 4311);
const baseURL = `http://127.0.0.1:${port}/reservations-restaurants/`;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: process.env["CI"] !== undefined,
  retries: process.env["CI"] === undefined ? 0 : 1,
  reporter: process.env["CI"] === undefined ? "list" : [["list"], ["html", { open: "never" }]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    trace: "retain-on-failure",
    ...(executablePath === undefined ? {} : { launchOptions: { executablePath } }),
  },
  projects: [{ name: "chromium" }],
  // Serves dist/ as GitHub Pages does: run `pnpm build` first. A server left by another worktree must never answer
  // for this one.
  webServer: { command: "pnpm serve", url: baseURL, reuseExistingServer: false },
});
