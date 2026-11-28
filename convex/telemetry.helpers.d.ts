import type { TestConvex } from "convex-test";
import type { GenericSchema, SchemaDefinition } from "convex/server";

/** Registers the PostHog component under the name `convex.config.ts` mounts it with. */
export function registerPosthog(t: TestConvex<SchemaDefinition<GenericSchema, boolean>>): void;
