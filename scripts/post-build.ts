/// <reference types="node" />
// GitHub Pages serves 404.html for any unknown path: the SPA shell must answer deep links.
import { copyFileSync } from "node:fs";

const OUT_DIR = "dist";

copyFileSync(`${OUT_DIR}/index.html`, `${OUT_DIR}/404.html`);
console.log(`${OUT_DIR}: 404.html written`);
