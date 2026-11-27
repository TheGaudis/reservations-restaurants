/// <reference types="node" />
import { copyFileSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { notInCatalogue, notPrecompiled } from "../src/intl/precompiled.ts";

const OUT_DIR = "dist";

function fail(lines: string[]): never {
  console.error(lines.join("\n"));
  process.exit(1);
}

// Every message must reach the build precompiled: one that did not throws in production only, where the ICU parser
// is aliased away (vite.config.ts), while every test passes.
const ids = Object.keys(JSON.parse(readFileSync("translations/fr.json", "utf8")) as object);
const files = readdirSync(`${OUT_DIR}/assets`).filter((file) => file.endsWith(".js"));
const chunks = files.map((file) => readFileSync(`${OUT_DIR}/assets/${file}`, "utf8"));
const broken = notPrecompiled(ids, chunks);
if (broken.length > 0) {
  fail([
    `${OUT_DIR}: ${broken.length} message(s) of translations/fr.json are not precompiled in the build:`,
    ...broken.map((id) => `  - ${id}`),
    "Each would show nothing, or throw, in production. Write the message as <FormattedMessage id defaultMessage />",
    "or as `defineMessage({ id, defaultMessage })` with `id` before `defaultMessage`, never as a plain object.",
    "If the message was removed from the code, run `pnpm i18n:extract`.",
  ]);
}
console.log(`${OUT_DIR}: ${ids.length} messages precompiled`);

// The Alsatian catalogue is a chunk of its own, loaded when that language is chosen: every id, as an AST.
const catalogueFiles = files.filter((file) => file.startsWith("gsw.compiled-"));
if (catalogueFiles.length !== 1) {
  fail([
    `${OUT_DIR}: expected one chunk of the Alsatian catalogue, found ${catalogueFiles.length}`,
  ]);
}
const catalogueFile = path.resolve(OUT_DIR, "assets", catalogueFiles.join(""));
const catalogue: unknown = (await import(pathToFileURL(catalogueFile).href)).default;
// A French message the catalogue lacks is not a failure: it shows in French.
const alsatianIds = Object.keys(
  JSON.parse(readFileSync("translations/gsw.json", "utf8")) as object,
);
const notCompiled = notInCatalogue(alsatianIds, catalogue);
if (notCompiled.length > 0) {
  fail([
    `${OUT_DIR}: ${notCompiled.length} message(s) of translations/gsw.json are not precompiled in the build:`,
    ...notCompiled.map((id) => `  - ${id}`),
    "Run `pnpm i18n:compile`.",
  ]);
}
console.log(`${OUT_DIR}: ${alsatianIds.length} Alsatian messages precompiled`);

// GitHub Pages serves 404.html for any unknown path: the SPA shell must answer deep links.
copyFileSync(`${OUT_DIR}/index.html`, `${OUT_DIR}/404.html`);
console.log(`${OUT_DIR}: 404.html written`);
