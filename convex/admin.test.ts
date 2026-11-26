import { ConvexError } from "convex/values";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { backend, signedIn, type Backend } from "./test.setup.ts";

afterEach(() => {
  vi.unstubAllEnvs();
});

async function outcome(run: Promise<unknown>): Promise<string> {
  try {
    await run;
    return "allowed";
  } catch (error) {
    if (error instanceof ConvexError) return String(error.data.code);
    throw error;
  }
}

function roleOf(t: Backend, userId: Id<"users">) {
  return t.run(async (ctx) => (await ctx.db.get("users", userId))?.role);
}

describe("access", () => {
  type Caller = Pick<Backend, "query" | "mutation">;
  const calls: [string, (as: Caller, userId: Id<"users">) => Promise<unknown>][] = [
    ["accounts", (as) => as.query(api.admin.accounts, {})],
    ["setRole", (as, userId) => as.mutation(api.admin.setRole, { userId, role: "staff" })],
  ];

  it.each(calls)("%s refuses an anonymous caller", async (_, call) => {
    const t = backend();
    const { userId } = await signedIn(t, "user", "Ana Petit");
    expect(await outcome(call(t, userId))).toBe("unauthenticated");
  });

  it.each(
    calls.flatMap(([name, call]) => [
      [name, "user", call] as const,
      [name, "staff", call] as const,
    ]),
  )("%s refuses a %s account", async (_, role, call) => {
    const t = backend();
    const { userId } = await signedIn(t, "user", "Ana Petit");
    const { as } = await signedIn(t, role, "Bo Roux");
    expect(await outcome(call(as, userId))).toBe("forbidden");
    expect(await roleOf(t, userId)).toBe("user");
  });

  it.each(calls)("%s is allowed to an admin", async (_, call) => {
    const t = backend();
    const { userId } = await signedIn(t, "user", "Ana Petit");
    const { as } = await signedIn(t, "admin", "Bo Roux");
    expect(await outcome(call(as, userId))).toBe("allowed");
  });
});

describe("accounts", () => {
  it("lists the confirmed accounts by name, with their address, class, tier and role, and nothing else", async () => {
    const t = backend();
    const { as, userId: adminId } = await signedIn(t, "admin", "Zoé Admin");
    const elodie = await t.run((ctx) =>
      ctx.db.insert("users", {
        name: "Élodie Martin",
        email: "elodie@lycee.example",
        role: "user",
        tier: "student",
        className: "1 CAP",
      }),
    );
    await t.run((ctx) => ctx.db.insert("users", { name: "", email: "", role: "user" }));
    const unnamed = await t.run((ctx) =>
      ctx.db.insert("users", { name: "", email: "nouveau@lycee.example", role: "user" }),
    );
    expect(await as.query(api.admin.accounts, {})).toEqual([
      {
        id: unnamed,
        name: "",
        email: "nouveau@lycee.example",
        className: null,
        tier: null,
        role: "user",
      },
      {
        id: elodie,
        name: "Élodie Martin",
        email: "elodie@lycee.example",
        className: "1 CAP",
        tier: "student",
        role: "user",
      },
      {
        id: adminId,
        name: "Zoé Admin",
        email: "admin.zoé.admin@lycee.example",
        className: "2 MHR",
        tier: null,
        role: "admin",
      },
    ]);
  });
});

describe("setRole", () => {
  it.each([
    ["user", "staff"],
    ["staff", "admin"],
    ["staff", "user"],
    ["admin", "staff"],
  ] as const)("turns a %s into %s", async (from, to) => {
    const t = backend();
    const { as } = await signedIn(t, "admin", "Ana Admin");
    const { userId } = await signedIn(t, from, "Bo Roux");
    await as.mutation(api.admin.setRole, { userId, role: to });
    expect(await roleOf(t, userId)).toBe(to);
  });

  it("refuses an account that never confirmed its address, or that was removed", async () => {
    const t = backend();
    const { as } = await signedIn(t, "admin");
    const unconfirmed = await t.run((ctx) =>
      ctx.db.insert("users", { name: "", email: "", role: "user" }),
    );
    expect(
      await outcome(as.mutation(api.admin.setRole, { userId: unconfirmed, role: "staff" })),
    ).toBe("accountNotFound");
    const { userId: removed } = await signedIn(t, "user", "Bo Roux");
    await t.run((ctx) => ctx.db.delete("users", removed));
    expect(await outcome(as.mutation(api.admin.setRole, { userId: removed, role: "staff" }))).toBe(
      "accountNotFound",
    );
  });

  it("refuses to take the role of the last admin, who keeps it", async () => {
    const t = backend();
    const { as, userId } = await signedIn(t, "admin");
    for (const role of ["staff", "user"] as const) {
      expect(await outcome(as.mutation(api.admin.setRole, { userId, role }))).toBe("lastAdmin");
    }
    expect(await roleOf(t, userId)).toBe("admin");
  });

  it("lets an admin step down while another admin remains", async () => {
    const t = backend();
    const { as, userId } = await signedIn(t, "admin", "Ana Admin");
    await signedIn(t, "admin", "Bo Admin");
    await as.mutation(api.admin.setRole, { userId, role: "staff" });
    expect(await roleOf(t, userId)).toBe("staff");
    // No longer an admin: the next change is refused.
    expect(await outcome(as.mutation(api.admin.setRole, { userId, role: "admin" }))).toBe(
      "forbidden",
    );
  });

  it("keeps one admin when the last two demote each other at the same moment", async () => {
    const t = backend();
    const ana = await signedIn(t, "admin", "Ana Admin");
    const bo = await signedIn(t, "admin", "Bo Admin");
    const results = await Promise.allSettled([
      ana.as.mutation(api.admin.setRole, { userId: bo.userId, role: "user" }),
      bo.as.mutation(api.admin.setRole, { userId: ana.userId, role: "user" }),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const roles = [await roleOf(t, ana.userId), await roleOf(t, bo.userId)];
    expect(roles.filter((role) => role === "admin")).toHaveLength(1);
  });

  it("keeps one admin when the last two step down at the same moment", async () => {
    const t = backend();
    const ana = await signedIn(t, "admin", "Ana Admin");
    const bo = await signedIn(t, "admin", "Bo Admin");
    const results = await Promise.allSettled([
      ana.as.mutation(api.admin.setRole, { userId: ana.userId, role: "staff" }),
      bo.as.mutation(api.admin.setRole, { userId: bo.userId, role: "staff" }),
    ]);
    expect(results.map((result) => result.status).toSorted()).toEqual(["fulfilled", "rejected"]);
    const roles = [await roleOf(t, ana.userId), await roleOf(t, bo.userId)];
    expect(roles.toSorted()).toEqual(["admin", "staff"]);
  });
});
