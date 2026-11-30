import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import formatjs from "@formatjs/unplugin/vite";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

// No router plugin here: routes are tested with the committed routeTree.gen.ts.
const executablePath = process.env["PLAYWRIGHT_CHROMIUM_EXECUTABLE"]; // cloud sessions: /opt/pw-browsers/chromium

// One fresh object per project: Vitest must not share a browser config between projects.
// Port of the browser-mode server: parallel runs (other worktrees) set VITEST_BROWSER_PORT, and strictPort makes a
// collision fail instead of loading another checkout's files.
const browserPort = Number(process.env["VITEST_BROWSER_PORT"] ?? "63315");

const browserMode = (portOffset: number) => ({
  api: { port: browserPort + portOffset, strictPort: true },
  browser: {
    enabled: true,
    headless: true,
    provider: playwright({
      contextOptions: { locale: "fr-FR", timezoneId: "Europe/Paris" },
      ...(executablePath === undefined ? {} : { launchOptions: { executablePath } }),
    }),
    instances: [{ browser: "chromium" as const }],
  },
});

// Convex Auth hashes passwords in WebAssembly and imports the `.wasm` file as a compiled module, which the Convex
// bundler provides. For the backend tests, each `.wasm` import resolves to a JavaScript file written next to
// Vite's cache, which compiles the same bytes. A real file: Vitest reads module ids as paths.
const WASM_DIR = path.resolve("node_modules/.vite/wasm-modules");
const wasmModule = (): Plugin => ({
  name: "wasm-module",
  enforce: "pre",
  resolveId(source, importer) {
    if (!source.endsWith(".wasm") || importer === undefined) return null;
    const wasm = readFileSync(path.resolve(path.dirname(importer), source));
    const file = path.join(WASM_DIR, `${createHash("sha256").update(wasm).digest("hex")}.js`);
    if (!existsSync(file)) {
      mkdirSync(WASM_DIR, { recursive: true });
      writeFileSync(
        file,
        `export default new WebAssembly.Module(Uint8Array.from(atob("${wasm.toString("base64")}"), (c) => c.charCodeAt(0)));\n`,
      );
    }
    return file;
  },
});

// Directories whose tests need a DOM; a .tsx test runs in the browser wherever it lives.
const BROWSER_DIRS = "src/{ui,routes}/**";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [react(), formatjs({ ast: true, preserveWhitespace: true })],
  // Prebundled up front: a cold Vite cache otherwise reloads the browser page in the middle of a run.
  // Base UI: the components wrapped in ui/.
  optimizeDeps: {
    include: [
      "react-intl",
      "@tanstack/react-query",
      "@tanstack/react-form",
      "@tanstack/react-router",
      "@base-ui/react/button",
      "@base-ui/react/checkbox",
      "@base-ui/react/checkbox-group",
      "@base-ui/react/collapsible",
      "@base-ui/react/field",
      "@base-ui/react/fieldset",
      "@base-ui/react/input",
      "@base-ui/react/number-field",
      "@base-ui/react/popover",
      "@base-ui/react/radio",
      "@base-ui/react/radio-group",
      "@base-ui/react/toast",
      "@base-ui/react/toggle",
      "@base-ui/react/toggle-group",
    ],
  },
  test: {
    restoreMocks: true,
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          env: { TZ: "Europe/Paris" },
          include: ["src/**/*.test.ts"],
          exclude: [`${BROWSER_DIRS}/*`],
          setupFiles: ["src/test/setup-node.ts"],
        },
      },
      // Backend functions on convex-test, in the edge runtime as Convex runs them.
      {
        extends: true,
        plugins: [wasmModule()],
        test: {
          name: "convex",
          environment: "edge-runtime",
          // The first test of a file loads every module of `convex/`, and the one of `auth.test.ts` the password
          // hashing too: beside the two browser projects that took 4.9 s, measured, against the default of 5 s.
          testTimeout: 15_000,
          include: ["convex/**/*.test.ts"],
          server: { deps: { inline: ["convex-test", "@convex-dev/auth", "password-hash-wasm"] } },
        },
      },
      {
        extends: true,
        test: {
          name: "browser",
          include: ["src/**/*.test.tsx", `${BROWSER_DIRS}/*.test.ts`],
          setupFiles: ["src/test/setup-browser.ts"],
          ...browserMode(0),
        },
      },
      // storybookTest replaces test.include with the stories of .storybook/main.ts: a project of its own, without
      // setupFiles.
      {
        extends: true,
        plugins: [storybookTest({ configDir: ".storybook" })],
        test: { name: "storybook", ...browserMode(1) },
      },
    ],
  },
});
