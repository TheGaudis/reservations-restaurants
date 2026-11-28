/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import type { AnyDataModel, GenericMutationCtx } from "convex/server";
import { vi } from "vitest";

import { api } from "./_generated/api.js";
import type { Doc, Id } from "./_generated/dataModel.js";
import {
  registerCore,
  registerEmail,
  registerPassword,
  registerResendStub,
} from "./auth.helpers.js";
import schema from "./schema.ts";
import { registerPosthog } from "./telemetry.helpers.js";

const modules = import.meta.glob(["./**/*.ts", "./_generated/*.js", "!./**/*.*.ts"]);

/** Domain of the addresses the tests sign up with; `backend()` allows it and no other. */
export const SCHOOL_DOMAIN = "lycee.example";

/**
 * A fresh in-memory backend with the schema, every function of `convex/` and the components of Convex Auth. The
 * Resend component is a stub that records the emails: read them with `sentEmails` of
 * `auth.helpers.js`. Each test file calls `vi.unstubAllEnvs()` after each test.
 */
export function backend() {
  vi.stubEnv("ALLOWED_EMAIL_DOMAINS", SCHOOL_DOMAIN);
  vi.stubEnv("RESEND_API_KEY", "re_test_key");
  vi.stubEnv("SENDER_EMAIL", "reservations@lycee.example");
  vi.stubEnv("SITE_URL", "https://site.example/reservations");
  // Convex sets it on a real deployment; Convex Auth checks the issuer of its tokens against it.
  vi.stubEnv("CONVEX_CLOUD_URL", "https://backend.example");
  const t = convexTest(schema, modules);
  registerCore(t);
  registerPassword(t);
  registerEmail(t);
  registerResendStub(t);
  registerPosthog(t);
  return t;
}

export type Backend = ReturnType<typeof backend>;

type ComponentCtx = GenericMutationCtx<AnyDataModel>;

/** Runs `handler` against a component's own tables. convex-test has it at runtime and does not declare it yet. */
function runInComponent<Output>(
  t: Backend,
  path: string,
  handler: (ctx: ComponentCtx) => Promise<Output>,
): Promise<Output> {
  const withComponents = t as unknown as {
    runInComponent(path: string, handler: (ctx: ComponentCtx) => Promise<Output>): Promise<Output>;
  };
  return withComponents.runInComponent(path, handler);
}

/**
 * An account with `role`, and the backend as called from one of its sessions. The session is written straight into
 * Convex Auth's tables, the way the library's own tests do; `auth.test.ts` covers the real sign-up and sign-in.
 */
export async function signedIn(t: Backend, role: Doc<"users">["role"], name = "Camille Martin") {
  const userId: Id<"users"> = await t.run((ctx) =>
    ctx.db.insert("users", {
      name,
      email: `${role}.${name.toLowerCase().replaceAll(" ", ".")}@${SCHOOL_DOMAIN}`,
      className: "2 MHR",
      role,
    }),
  );
  return { userId, as: await sessionOf(t, userId) };
}

/** The backend as called from a new session of an existing account. */
export async function sessionOf(t: Backend, userId: Id<"users">) {
  const sessionId = await runInComponent(t, "auth", (ctx) =>
    ctx.db.insert("sessions", { userId, component: "authPassword" }),
  );
  return t.withIdentity({ subject: sessionId });
}

const isMenu = <Detail extends { mode: string }>(
  detail: Detail,
): detail is Extract<Detail, { mode: "menu" }> => detail.mode === "menu";

/** The detail of a `menu` service as a query returns it; fails the test on a missing service or a takeaway day. */
export function menuDetail<Detail extends { mode: string }>(
  service: { detail: Detail } | null,
): Extract<Detail, { mode: "menu" }> {
  if (service === null || !isMenu(service.detail)) throw new Error("Not a menu service");
  return service.detail;
}

/** The staff view of a `menu` service; fails the test otherwise. */
export function menuView<View extends { detail: { mode: string } }>(
  view: View | null,
): Extract<View, { detail: { mode: "menu" } }> {
  const isMenuView = (candidate: View): candidate is Extract<View, { detail: { mode: "menu" } }> =>
    candidate.detail.mode === "menu";
  if (view === null || !isMenuView(view)) throw new Error("Not a menu service");
  return view;
}

/** The staff view of a takeaway day; fails the test otherwise. */
export function itemsView<View extends { detail: { mode: string } }>(
  view: View | null,
): Extract<View, { detail: { mode: "items" } }> {
  const isItemsView = (
    candidate: View,
  ): candidate is Extract<View, { detail: { mode: "items" } }> => candidate.detail.mode === "items";
  if (view === null || !isItemsView(view)) throw new Error("Not a takeaway day");
  return view;
}

type Session = Awaited<ReturnType<typeof sessionOf>>;

/** A draft on one date, created as the form « Nouveau jour » does with a single date. */
export async function createDraft(
  as: Pick<Backend, "mutation">,
  day: { restaurant: string; date: string; mode: "menu" | "items" },
): Promise<Id<"services">> {
  const { date, ...rest } = day;
  const [serviceId] = await as.mutation(api.services.createDrafts, { ...rest, dates: [date] });
  if (serviceId === undefined) throw new Error("No draft was created");
  return serviceId;
}

/**
 * A published `menu` day, created the way staff do it: a draft, filled in, then published. Unset, the cutoff and
 * the prices stay those the draft started with.
 */
export async function openMenuDay(
  as: Session,
  day: {
    restaurant: string;
    date: string;
    menu: string;
    theme: string;
    note: string;
    capacity: number;
    closesAt?: number;
    prices?: { student: number; staff: number; external: number };
  },
): Promise<Id<"services">> {
  const { restaurant, date, closesAt, prices, ...offer } = day;
  const serviceId = await createDraft(as, { restaurant, date, mode: "menu" });
  const draft = menuView(await as.query(api.services.forStaff, { restaurant, date }));
  await as.mutation(api.services.updateMenu, {
    serviceId,
    ...offer,
    closesAt: closesAt ?? draft.closesAt,
    prices: prices ?? draft.detail.prices,
  });
  await as.mutation(api.services.publish, { serviceId });
  return serviceId;
}

/**
 * A takeaway day marked published before it has an item, which `services.publish` refuses: the tests of items and
 * orders add their own afterwards.
 */
export async function openItemsDay(
  t: Backend,
  as: Session,
  day: { restaurant: string; date: string; theme?: string; note?: string; closesAt?: number },
): Promise<Id<"services">> {
  const { restaurant, date } = day;
  const serviceId = await createDraft(as, { restaurant, date, mode: "items" });
  if (day.theme !== undefined || day.note !== undefined || day.closesAt !== undefined) {
    const draft = await as.query(api.services.forStaff, { restaurant, date });
    if (draft === null) throw new Error("The draft is missing");
    await as.mutation(api.services.updateItemsDay, {
      serviceId,
      theme: day.theme ?? "",
      note: day.note ?? "",
      closesAt: day.closesAt ?? draft.closesAt,
    });
  }
  await t.run((ctx) => ctx.db.patch("services", serviceId, { status: "open" }));
  return serviceId;
}
