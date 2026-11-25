/// <reference types="node" />
import { defineConfig, devices } from "@playwright/test";

// Cloud sessions: the preinstalled Chromium does not match Playwright's revision, hence the explicit path.
const executablePath = process.env["PLAYWRIGHT_CHROMIUM_EXECUTABLE"];
// Default port of `pnpm serve`; sessions running in parallel set their own.
const port = Number(process.env["E2E_REACT_PORT"] ?? 4311);
const baseURL = `http://127.0.0.1:${port}/reservations-restaurants/`;

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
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
  // A local Convex backend, which `e2e/global-setup.ts` fills with the demo data, then dist/ served as GitHub Pages does: run `pnpm build` first, with
  // VITE_CONVEX_URL set to the backend below. A server left by another worktree must never answer for this one.
  webServer: [
    {
      command: "pnpm dev:backend",
      env: { CONVEX_AGENT_MODE: "anonymous" },
      url: "http://127.0.0.1:3210/version",
      reuseExistingServer: process.env["CI"] === undefined,
    },
    { command: "pnpm serve", url: baseURL, reuseExistingServer: false },
  ],
});
