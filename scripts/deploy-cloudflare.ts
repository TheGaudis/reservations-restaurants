/// <reference types="node" />
// First half of `pnpm deploy:cloudflare`: pushes `convex/` to the cloud development deployment named by the deploy
// key of .env.cloudflare.local, then builds the site against it, served at /. `wrangler deploy` uploads dist/ next.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const ENV_FILE = ".env.cloudflare.local";
const OUT_DIR = "dist";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

if (!existsSync(ENV_FILE)) {
  fail(
    [
      `${ENV_FILE} is missing. Create it with the deploy key of a Convex development deployment:`,
      "  CONVEX_DEPLOY_KEY=dev:…",
      "The key comes from the settings of the deployment in the Convex dashboard.",
    ].join("\n"),
  );
}
const settings = parseEnv(readFileSync(ENV_FILE, "utf8"));
const deployKey = settings["CONVEX_DEPLOY_KEY"];
if (deployKey === undefined || deployKey === "") fail(`${ENV_FILE}: CONVEX_DEPLOY_KEY is not set.`);
// This script pushes functions without a review: it must never reach the production deployment.
if (!deployKey.startsWith("dev:")) {
  fail(
    `${ENV_FILE}: CONVEX_DEPLOY_KEY must be the key of a development deployment (it starts with « dev: »).`,
  );
}

// Optional: the PostHog project the development site reports to. Unset, the site measures nothing.
const posthogKey = settings["VITE_POSTHOG_KEY"];

// `convex deploy` runs the build with VITE_CONVEX_URL set to the deployment it just pushed to.
execFileSync(
  "convex",
  ["deploy", "--cmd", "pnpm build", "--cmd-url-env-var-name", "VITE_CONVEX_URL"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      CONVEX_DEPLOY_KEY: deployKey,
      BASE_PATH: "/",
      ...(posthogKey === undefined ? {} : { VITE_POSTHOG_KEY: posthogKey }),
    },
  },
);

// A development site stays out of search engines. The consent page of agents refuses to be framed; GitHub Pages
// cannot say so, and the page checks it itself there.
writeFileSync(
  `${OUT_DIR}/_headers`,
  "/*\n  X-Robots-Tag: noindex\n/connect\n  Content-Security-Policy: frame-ancestors 'none'\n",
);
console.log(`${OUT_DIR}: _headers written`);
