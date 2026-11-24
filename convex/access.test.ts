import { ConvexError } from "convex/values";
import { afterEach, describe, expect, it, vi } from "vitest";

import { currentUser, requireAdmin, requireStaff, requireUser } from "./access.ts";
import { backend, signedIn } from "./test.setup.ts";

afterEach(() => {
  vi.unstubAllEnvs();
});

const guards = { requireUser, requireStaff, requireAdmin };

async function outcome(run: Promise<unknown>): Promise<string> {
  try {
    await run;
    return "allowed";
  } catch (error) {
    if (error instanceof ConvexError) return String(error.data.code);
    throw error;
  }
}

describe("access guards", () => {
  it.each([
    ["requireUser", "user", "allowed"],
    ["requireUser", "staff", "allowed"],
    ["requireUser", "admin", "allowed"],
    ["requireStaff", "user", "forbidden"],
    ["requireStaff", "staff", "allowed"],
    ["requireStaff", "admin", "allowed"],
    ["requireAdmin", "user", "forbidden"],
    ["requireAdmin", "staff", "forbidden"],
    ["requireAdmin", "admin", "allowed"],
  ] as const)("%s with a %s account: %s", async (guard, role, expected) => {
    const t = backend();
    const { as } = await signedIn(t, role);
    expect(await outcome(as.query((ctx) => guards[guard](ctx)))).toBe(expected);
  });

  it.each(["requireUser", "requireStaff", "requireAdmin"] as const)(
    "%s refuses an anonymous caller",
    async (guard) => {
      const t = backend();
      expect(await outcome(t.query((ctx) => guards[guard](ctx)))).toBe("unauthenticated");
    },
  );

  it("refuses a session whose account no longer exists", async () => {
    const t = backend();
    const { userId, as } = await signedIn(t, "admin");
    await t.run((ctx) => ctx.db.delete("users", userId));
    expect(await outcome(as.query((ctx) => requireUser(ctx)))).toBe("unauthenticated");
  });

  it("refuses a token whose session does not exist", async () => {
    const t = backend();
    const { userId } = await signedIn(t, "admin");
    const forged = t.withIdentity({ subject: userId });
    expect(await outcome(forged.query((ctx) => requireUser(ctx)))).toBe("unauthenticated");
  });

  it("returns the user document of the caller", async () => {
    const t = backend();
    const { userId, as } = await signedIn(t, "staff");
    const user = await as.query((ctx) => requireStaff(ctx));
    expect(user).toMatchObject({ _id: userId, role: "staff" });
  });
});

describe("currentUser", () => {
  it("is null for an anonymous caller", async () => {
    const t = backend();
    expect(await t.query((ctx) => currentUser(ctx))).toBeNull();
  });
});
