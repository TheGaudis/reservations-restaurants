/// <reference types="vite/client" />
import { convexTest } from "convex-test";

import schema from "./schema.ts";

const modules = import.meta.glob(["./**/*.ts", "./_generated/*.js", "!./**/*.*.ts"]);

/** A fresh in-memory backend with the schema and every function of `convex/`. */
export function backend() {
  return convexTest(schema, modules);
}

export type Backend = ReturnType<typeof backend>;
