/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as access from "../access.js";
import type * as admin from "../admin.js";
import type * as auth from "../auth.js";
import type * as bookings from "../bookings.js";
import type * as crons from "../crons.js";
import type * as domains from "../domains.js";
import type * as email from "../email.js";
import type * as emailCopy from "../emailCopy.js";
import type * as functions from "../functions.js";
import type * as http from "../http.js";
import type * as items from "../items.js";
import type * as mcp from "../mcp.js";
import type * as mcpAdminTools from "../mcpAdminTools.js";
import type * as mcpDinerTools from "../mcpDinerTools.js";
import type * as mcpStaffTools from "../mcpStaffTools.js";
import type * as mcpTool from "../mcpTool.js";
import type * as notificationCopy from "../notificationCopy.js";
import type * as notifications from "../notifications.js";
import type * as orders from "../orders.js";
import type * as reminders from "../reminders.js";
import type * as restaurants from "../restaurants.js";
import type * as seats from "../seats.js";
import type * as seed from "../seed.js";
import type * as services from "../services.js";
import type * as staffBookings from "../staffBookings.js";
import type * as staffOrders from "../staffOrders.js";
import type * as telemetry from "../telemetry.js";
import type * as testing from "../testing.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  access: typeof access;
  admin: typeof admin;
  auth: typeof auth;
  bookings: typeof bookings;
  crons: typeof crons;
  domains: typeof domains;
  email: typeof email;
  emailCopy: typeof emailCopy;
  functions: typeof functions;
  http: typeof http;
  items: typeof items;
  mcp: typeof mcp;
  mcpAdminTools: typeof mcpAdminTools;
  mcpDinerTools: typeof mcpDinerTools;
  mcpStaffTools: typeof mcpStaffTools;
  mcpTool: typeof mcpTool;
  notificationCopy: typeof notificationCopy;
  notifications: typeof notifications;
  orders: typeof orders;
  reminders: typeof reminders;
  restaurants: typeof restaurants;
  seats: typeof seats;
  seed: typeof seed;
  services: typeof services;
  staffBookings: typeof staffBookings;
  staffOrders: typeof staffOrders;
  telemetry: typeof telemetry;
  testing: typeof testing;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authEmail: import("@convex-dev/auth/components/email/_generated/component.js").ComponentApi<"authEmail">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
  posthog: import("@posthog/convex/_generated/component.js").ComponentApi<"posthog">;
  mcp: import("@convex-dev/mcp/_generated/component.js").ComponentApi<"mcp">;
};
