import { afterEach, describe, expect, it, vi } from "vitest";

import { api, internal } from "./_generated/api.js";
import { sentEmails, sessionIdentity } from "./auth.helpers.js";
import { backend } from "./test.setup.ts";

afterEach(() => {
  vi.unstubAllEnvs();
});

const PASSWORD = "correct horse battery staple";

/** The backend as a browser calls it: Convex Auth rate-limits by client address and refuses a call without one. */
function browser() {
  return backend().withRequestMetadata({ ip: "203.0.113.7", userAgent: "vitest" });
}

type Backend = ReturnType<typeof browser>;

/** The `code` of the link in the last email sent to `to`. */
async function emailedCode(t: Backend, to: string): Promise<string> {
  const email = (await sentEmails(t)).findLast((sent) => sent.to.includes(to));
  const link = /^https:\/\/\S+$/mu.exec(email?.text ?? "")?.[0];
  if (link === undefined) throw new Error(`No link was emailed to ${to}`);
  const code = new URL(link).searchParams.get("code");
  if (code === null) throw new Error(`The link emailed to ${to} has no code`);
  return code;
}

async function signUp(t: Backend, email: string) {
  const started = await t.mutation(api.auth.signUpWithEmailPassword, { email, password: PASSWORD });
  if (!started.success) throw new Error(`Sign-up failed: ${started.userError.error}`);
  return started.browserSecret;
}

describe("sign-up", () => {
  it("emails a French message with a link to the confirmation page", async () => {
    const t = browser();
    await signUp(t, "camille@lycee.example");
    const [email, ...others] = await sentEmails(t);
    expect(others).toEqual([]);
    expect(email).toMatchObject({
      from: "Réservations <reservations@lycee.example>",
      to: ["camille@lycee.example"],
      subject: "Confirmez votre adresse e-mail",
    });
    expect(email?.text).toContain("https://site.example/reservations/sign-up/confirm?code=");
    expect(email?.text).toContain("Ce lien est valable");
  });

  it("opens a session once the link is followed, and writes the address on the account", async () => {
    const t = browser();
    const browserSecret = await signUp(t, "camille@lycee.example");
    const emailCode = await emailedCode(t, "camille@lycee.example");
    const completed = await t.mutation(api.auth.completeSignUpWithEmailPassword, {
      emailCode,
      browserSecret,
    });
    expect(completed.status).toBe("complete");
    if (completed.status !== "complete") return;
    const camille = t.withIdentity(sessionIdentity(completed.tokens));
    expect(await camille.query(api.users.me)).toMatchObject({
      name: "",
      email: "camille@lycee.example",
      role: "user",
    });
  });

  it("does not let an account sign in before its address is confirmed", async () => {
    const t = browser();
    await signUp(t, "camille@lycee.example");
    const result = await t.mutation(api.auth.signInWithEmailPassword, {
      email: "camille@lycee.example",
      password: PASSWORD,
    });
    expect(result.status).not.toBe("complete");
  });

  it("refuses the link in a browser that did not start the sign-up", async () => {
    const t = browser();
    await signUp(t, "camille@lycee.example");
    const emailCode = await emailedCode(t, "camille@lycee.example");
    const completed = await t.mutation(api.auth.completeSignUpWithEmailPassword, {
      emailCode,
      browserSecret: "not-the-secret-of-this-browser",
    });
    expect(completed.status).not.toBe("complete");
  });

  it("creates nothing and emails nobody for an address outside the school domains", async () => {
    const t = browser();
    const attempt = t.mutation(api.auth.signUpWithEmailPassword, {
      email: "visitor@elsewhere.example",
      password: PASSWORD,
    });
    await expect(attempt).rejects.toMatchObject({ data: { code: "domainNotAllowed" } });
    expect(await sentEmails(t)).toEqual([]);
    expect(await t.run((ctx) => ctx.db.query("users").collect())).toEqual([]);
  });

  it("refuses everyone when no domain is configured", async () => {
    const t = browser();
    vi.stubEnv("ALLOWED_EMAIL_DOMAINS", "");
    const attempt = t.mutation(api.auth.signUpWithEmailPassword, {
      email: "camille@lycee.example",
      password: PASSWORD,
    });
    await expect(attempt).rejects.toMatchObject({ data: { code: "domainNotAllowed" } });
    expect(await t.run((ctx) => ctx.db.query("users").collect())).toEqual([]);
  });

  it("creates nothing and emails nobody while the address of the site is not set", async () => {
    const t = browser();
    vi.stubEnv("SITE_URL", "");
    const attempt = t.mutation(api.auth.signUpWithEmailPassword, {
      email: "camille@lycee.example",
      password: PASSWORD,
    });
    await expect(attempt).rejects.toMatchObject({ data: { code: "siteUrlMissing" } });
    expect(await t.run((ctx) => ctx.db.query("users").collect())).toEqual([]);
    expect(await sentEmails(t)).toEqual([]);
  });

  it("stores the confirmed address in lowercase", async () => {
    const t = browser();
    const browserSecret = await signUp(t, "Camille.Martin@Lycee.example");
    const emailCode = await emailedCode(t, "Camille.Martin@Lycee.example");
    const completed = await t.mutation(api.auth.completeSignUpWithEmailPassword, {
      emailCode,
      browserSecret,
    });
    if (completed.status !== "complete") throw new Error("sign-up was not completed");
    const camille = t.withIdentity(sessionIdentity(completed.tokens));
    expect(await camille.query(api.users.me)).toMatchObject({
      email: "camille.martin@lycee.example",
    });
  });
});

describe("sign-in", () => {
  async function confirmedAccount(t: Backend, email: string) {
    const browserSecret = await signUp(t, email);
    const emailCode = await emailedCode(t, email);
    await t.mutation(api.auth.completeSignUpWithEmailPassword, { emailCode, browserSecret });
  }

  it("opens a session with the right password", async () => {
    const t = browser();
    await confirmedAccount(t, "camille@lycee.example");
    const result = await t.mutation(api.auth.signInWithEmailPassword, {
      email: "camille@lycee.example",
      password: PASSWORD,
    });
    expect(result.status).toBe("complete");
    if (result.status !== "complete") return;
    const camille = t.withIdentity(sessionIdentity(result.tokens));
    expect(await camille.query(api.users.me)).toMatchObject({ email: "camille@lycee.example" });
  });

  it.each([
    ["a wrong password", "camille@lycee.example", "wrong horse battery staple"],
    ["an unknown address", "nobody@lycee.example", PASSWORD],
  ])("refuses %s", async (_case, email, password) => {
    const t = browser();
    await confirmedAccount(t, "camille@lycee.example");
    const result = await t.mutation(api.auth.signInWithEmailPassword, { email, password });
    expect(result.status).not.toBe("complete");
  });

  it("refuses an account whose `users` document is gone", async () => {
    const t = browser();
    await confirmedAccount(t, "camille@lycee.example");
    await t.run(async (ctx) => {
      for (const user of await ctx.db.query("users").collect())
        await ctx.db.delete("users", user._id);
    });
    const signIn = t.mutation(api.auth.signInWithEmailPassword, {
      email: "camille@lycee.example",
      password: PASSWORD,
    });
    await expect(signIn).rejects.toMatchObject({ data: { code: "accountRemoved" } });
  });

  it("lets a removed account sign up again with its address, and closes its sessions", async () => {
    const t = browser();
    vi.stubEnv("ALLOWED_EMAIL_DOMAINS", "lycee.example,e2e.example");
    const email = "tester@e2e.example";
    const browserSecret = await signUp(t, email);
    const first = await t.mutation(api.auth.completeSignUpWithEmailPassword, {
      emailCode: await emailedCode(t, email),
      browserSecret,
    });
    if (first.status !== "complete") throw new Error("The sign-up did not complete");

    expect(await t.mutation(internal.testing.purge)).toMatchObject({ users: 1 });

    const refreshed = await t.mutation(api.auth.refreshSession, {
      refreshToken: first.tokens.refreshToken,
    });
    expect(refreshed).toEqual({ kind: "noSession" });
    const signIn = await t.mutation(api.auth.signInWithEmailPassword, {
      email,
      password: PASSWORD,
    });
    expect(signIn.status).not.toBe("complete");

    await confirmedAccount(t, email);
    const again = await t.mutation(api.auth.signInWithEmailPassword, { email, password: PASSWORD });
    expect(again.status).toBe("complete");
  });

  it("refuses an account whose domain is no longer allowed, on sign-in and on password reset", async () => {
    const t = browser();
    await confirmedAccount(t, "camille@lycee.example");
    vi.stubEnv("ALLOWED_EMAIL_DOMAINS", "other.example");
    const signIn = t.mutation(api.auth.signInWithEmailPassword, {
      email: "camille@lycee.example",
      password: PASSWORD,
    });
    await expect(signIn).rejects.toMatchObject({ data: { code: "domainNotAllowed" } });
    const reset = t.mutation(api.auth.startPasswordRecovery, { email: "camille@lycee.example" });
    await expect(reset).rejects.toMatchObject({ data: { code: "domainNotAllowed" } });
  });

  it("emails a French reset link, and the new password then signs in", async () => {
    const t = browser();
    await confirmedAccount(t, "camille@lycee.example");
    const started = await t.mutation(api.auth.startPasswordRecovery, {
      email: "camille@lycee.example",
    });
    expect(started.success).toBe(true);
    if (!started.success) return;
    const reset = (await sentEmails(t)).at(-1);
    expect(reset?.subject).toBe("Choisissez un nouveau mot de passe");
    expect(reset?.text).toContain("https://site.example/reservations/reset-password/confirm?code=");
    const emailCode = await emailedCode(t, "camille@lycee.example");
    const newPassword = "another horse battery staple";
    const completed = await t.mutation(api.auth.completePasswordRecovery, {
      emailCode,
      browserSecret: started.browserSecret,
      newPassword,
    });
    expect(completed.status).toBe("complete");
    const result = await t.mutation(api.auth.signInWithEmailPassword, {
      email: "camille@lycee.example",
      password: newPassword,
    });
    expect(result.status).toBe("complete");
  });

  // The reset page shows this answer as « sent », the same as for an address with an account.
  it("emails nobody for a reset of an address without an account, and answers EMAIL_NOT_FOUND", async () => {
    const t = browser();
    const started = await t.mutation(api.auth.startPasswordRecovery, {
      email: "nobody@lycee.example",
    });
    expect(started).toEqual({ success: false, userError: { error: "EMAIL_NOT_FOUND" } });
    expect(await sentEmails(t)).toEqual([]);
  });
});

describe("email.deliver without a Resend key", () => {
  const EMAIL = {
    options: { apiKey: "", testMode: false, initialBackoffMs: 0, retryAttempts: 0 },
    from: "Réservations <reservations@lycee.example>",
    to: ["camille@lycee.example"],
    subject: "Validate your email address",
    text:
      "Open this link to validate your email address:\n\nhttps://site.example/sign-up/confirm?code=abc\n\n" +
      "The link stops working after 1 hour, and works only in the browser you started from.",
  };

  it("keeps the email, in French, instead of sending it", async () => {
    const t = browser();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await t.mutation(internal.email.deliver, EMAIL);
    expect(await sentEmails(t)).toEqual([]);
    const kept = await t.query(internal.email.lastKept, { to: "camille@lycee.example" });
    expect(kept?.subject).toBe("Confirmez votre adresse e-mail");
    expect(kept?.text).toContain("https://site.example/sign-up/confirm?code=abc");
    expect(await t.query(internal.email.lastKept, { to: "nobody@lycee.example" })).toBeNull();
  });

  it("refuses an address outside the school domains, with or without a key", async () => {
    const t = browser();
    const foreign = { ...EMAIL, to: ["camille@lycee.example", "visitor@elsewhere.example"] };
    await expect(t.mutation(internal.email.deliver, foreign)).rejects.toMatchObject({
      data: { code: "domainNotAllowed" },
    });
    await expect(
      t.mutation(internal.email.deliver, {
        ...foreign,
        options: { ...EMAIL.options, apiKey: "re_key" },
      }),
    ).rejects.toMatchObject({ data: { code: "domainNotAllowed" } });
    expect(await sentEmails(t)).toEqual([]);
  });

  it("sends an email it does not know exactly as it came", async () => {
    const t = browser();
    const unknown = {
      ...EMAIL,
      options: { ...EMAIL.options, apiKey: "re_key" },
      subject: "Something new",
      text: "Hello",
      html: "<p>Hello</p>",
    };
    await t.mutation(internal.email.deliver, unknown);
    expect(await sentEmails(t)).toMatchObject([
      { subject: "Something new", text: "Hello", html: "<p>Hello</p>" },
    ]);
  });
});

// A new backend receives its functions before its variables can be set: `convex/auth.ts` must load without them.
describe("a backend without the address of the site", () => {
  it("loads the sign-in functions", async () => {
    vi.stubEnv("SITE_URL", undefined);
    vi.resetModules();
    try {
      await expect(import("./auth.ts")).resolves.toHaveProperty("signUpWithEmailPassword");
    } finally {
      // The other tests load the module with the address of `test.setup.ts`.
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});
