import formatjs from "@formatjs/unplugin/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// GitHub Pages project site. Custom domain: BASE_PATH=/
const base = process.env["BASE_PATH"] ?? "/reservations-restaurants/";

export default defineConfig(({ command }) => ({
  base, // the router reads it as import.meta.env.BASE_URL (src/router.tsx): never hard-code /reservations-restaurants
  resolve: {
    tsconfigPaths: true, // @/* alias from tsconfig
    // Messages are precompiled to AST by @formatjs/unplugin: the build drops the ICU parser.
    alias:
      command === "build"
        ? {
            "@formatjs/icu-messageformat-parser": "@formatjs/icu-messageformat-parser/no-parser.js",
          }
        : {},
  },
  // Without it the dependency scan reads every HTML file in the tree (playwright-report/, storybook-static/).
  optimizeDeps: { entries: ["index.html"] },
  build: { sourcemap: true },
  plugins: [
    tanstackRouter({ target: "react", autoCodeSplitting: true }), // before react()
    react({ compiler: true }), // requires oxc-transform-react (experimental)
    formatjs({ ast: true, preserveWhitespace: true }), // defaultMessage kept (single locale), compiled to AST
  ],
}));
