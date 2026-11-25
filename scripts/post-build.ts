/// <reference types="node" />
import { copyFileSync, readdirSync, readFileSync } from "node:fs";

import { notPrecompiled } from "../src/intl/precompiled.ts";

const OUT_DIR = "dist";

// Every message must reach the build precompiled: one that did not throws in production only, where the ICU parser
// is aliased away (vite.config.ts), while every test passes.
const ids = Object.keys(JSON.parse(readFileSync("translations/fr.json", "utf8")) as object);
const chunks = readdirSync(`${OUT_DIR}/assets`)
  .filter((file) => file.endsWith(".js"))
  .map((file) => readFileSync(`${OUT_DIR}/assets/${file}`, "utf8"));
const broken = notPrecompiled(ids, chunks);
if (broken.length > 0) {
  console.error(
    [
      `${OUT_DIR}: ${broken.length} message(s) of translations/fr.json are not precompiled in the build:`,
      ...broken.map((id) => `  - ${id}`),
      "Each would show nothing, or throw, in production. Write the message as <FormattedMessage id defaultMessage />",
      "or as `defineMessage({ id, defaultMessage })` with `id` before `defaultMessage`, never as a plain object.",
      "If the message was removed from the code, run `pnpm i18n:extract`.",
    ].join("\n"),
  );
  process.exit(1);
}
console.log(`${OUT_DIR}: ${ids.length} messages precompiled`);

// GitHub Pages serves 404.html for any unknown path: the SPA shell must answer deep links.
copyFileSync(`${OUT_DIR}/index.html`, `${OUT_DIR}/404.html`);
console.log(`${OUT_DIR}: 404.html written`);
