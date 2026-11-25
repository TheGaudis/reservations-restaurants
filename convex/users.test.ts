import { ConvexError } from "convex/values";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { isAllowedEmail } from "./domains.ts";
import { backend, signedIn } from "./test.setup.ts";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("users.me", () => {
  it("answers null to an anonymous caller", async () => {
    const t = backend();
    expect(await t.query(api.users.me)).toBeNull();
  });

  it("answers the caller's own account, and only that one", async () => {
    const t = backend();
    const camille = await signedIn(t, "user", "Camille Martin");
    await signedIn(t, "admin", "Florian Durand");
    expect(await camille.as.query(api.users.me)).toEqual({
      id: camille.userId,
      name: "Camille Martin",
      email: "user.camille.martin@lycee.example",
      className: "2 MHR",
      role: "user",
      tier: null,
    });
  });
});

describe("users.updateProfile", () => {
  it("writes the trimmed name, the class and the tier of the caller, and of nobody else", async () => {
    const t = backend();
    const camille = await signedIn(t, "user", "Camille Martin");
    const other = await signedIn(t, "user", "Sacha Petit");
    await camille.as.mutation(api.users.updateProfile, {
      name: "  Camille Dupont ",
      className: " T MHR ",
      tier: "student",
    });
    expect(await camille.as.query(api.users.me)).toMatchObject({
      name: "Camille Dupont",
      className: "T MHR",
      tier: "student",
    });
    expect(await other.as.query(api.users.me)).toMatchObject({ name: "Sacha Petit", tier: null });
  });

  it("gives the tier whatever the role: an admin can pay as a student, a user as staff", async () => {
    const t = backend();
    const admin = await signedIn(t, "admin");
    const user = await signedIn(t, "user", "Sacha Petit");
    await admin.as.mutation(api.users.updateProfile, { name: "A", className: "", tier: "student" });
    await user.as.mutation(api.users.updateProfile, { name: "B", className: "", tier: "staff" });
    expect(await admin.as.query(api.users.me)).toMatchObject({ role: "admin", tier: "student" });
    expect(await user.as.query(api.users.me)).toMatchObject({ role: "user", tier: "staff" });
  });

  it("refuses a tier that is not one of the two", async () => {
    const t = backend();
    const { as } = await signedIn(t, "user");
    const call = as.mutation(api.users.updateProfile, {
      name: "Camille",
      className: "",
      // @ts-expect-error: the validator of the arguments refuses what the type refuses.
      tier: "external",
    });
    await expect(call).rejects.toThrow(/Validator/u);
    expect(await as.query(api.users.me)).toMatchObject({ tier: null });
  });

  it("removes the class when it is sent empty", async () => {
    const t = backend();
    const { as } = await signedIn(t, "staff");
    await as.mutation(api.users.updateProfile, {
      name: "Camille Martin",
      className: "",
      tier: "staff",
    });
    expect(await as.query(api.users.me)).toMatchObject({ className: null });
  });

  it.each([
    ["an empty name", { name: "   ", className: "" }, "name"],
    ["a name over 80 characters", { name: "a".repeat(81), className: "" }, "name"],
    ["a class over 40 characters", { name: "Camille", className: "b".repeat(41) }, "className"],
  ] as const)("refuses %s", async (_case, args, field) => {
    const t = backend();
    const { as } = await signedIn(t, "user");
    const error = await as
      .mutation(api.users.updateProfile, { ...args, tier: "student" })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ConvexError);
    expect(error).toMatchObject({ data: { code: "invalidProfile", field } });
  });

  it("refuses an anonymous caller", async () => {
    const t = backend();
    const call = t.mutation(api.users.updateProfile, {
      name: "Camille",
      className: "",
      tier: "student",
    });
    await expect(call).rejects.toMatchObject({ data: { code: "unauthenticated" } });
  });
});

describe("isAllowedEmail", () => {
  it.each([
    ["camille@lycee.example", true],
    ["Camille@LYCEE.example", true],
    ["camille@ac-strasbourg.example", true],
    ["camille@elsewhere.example", false],
    ["camille@sub.lycee.example", false],
    ["camille@lycee.example.evil.test", false],
    ["lycee.example", false],
    ["@lycee.example", false],
    ["", false],
  ])("%j: %s", (email, expected) => {
    expect(isAllowedEmail(email, ["lycee.example", "ac-strasbourg.example"])).toBe(expected);
  });
});

describe("users.signUpDomains", () => {
  it("answers the configured domains, lowercased, to anyone", async () => {
    const t = backend();
    vi.stubEnv("ALLOWED_EMAIL_DOMAINS", " Lycee.example, ac.example ,,");
    expect(await t.query(api.users.signUpDomains)).toEqual(["lycee.example", "ac.example"]);
  });
});

describe("users.purgeUnconfirmed", () => {
  const DAY = 24 * 3600 * 1000;

  afterEach(() => {
    vi.useRealTimers();
  });

  it("deletes the accounts left without an address for more than a day, and no other", async () => {
    vi.useFakeTimers({ now: Date.parse("2026-10-05T07:30:00.000Z") });
    const t = backend();
    const account = { name: "", role: "user" as const };
    const [old, recent, confirmed] = await t.run(async (ctx) => {
      const first = await ctx.db.insert("users", { ...account, email: "" });
      const third = await ctx.db.insert("users", { ...account, email: "camille@lycee.example" });
      return [first, null, third];
    });
    vi.setSystemTime(Date.now() + DAY + 1);
    const late = await t.run((ctx) => ctx.db.insert("users", { ...account, email: "" }));
    expect(recent).toBeNull();
    expect(await t.mutation(internal.users.purgeUnconfirmed)).toBe(1);
    const left = await t.run((ctx) => ctx.db.query("users").collect());
    expect(left.map((user) => user._id)).toEqual([confirmed, late]);
    expect(left.map((user) => user._id)).not.toContain(old);
  });
});

describe("users.setRole", () => {
  it("gives the role to the account of the address, whatever its case", async () => {
    const t = backend();
    const { as } = await signedIn(t, "user", "Camille Martin");
    await t.mutation(internal.users.setRole, {
      email: "User.Camille.Martin@lycee.example",
      role: "admin",
    });
    expect(await as.query(api.users.me)).toMatchObject({ role: "admin" });
  });

  it("fails for an address without an account", async () => {
    const t = backend();
    const call = t.mutation(internal.users.setRole, {
      email: "nobody@lycee.example",
      role: "staff",
    });
    await expect(call).rejects.toThrow("No account for nobody@lycee.example");
  });
});
