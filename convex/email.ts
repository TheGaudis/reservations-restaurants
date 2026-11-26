import { ConvexError, v } from "convex/values";

import { components, internal } from "./_generated/api.js";
import { env, internalMutation, internalQuery, type MutationCtx } from "./_generated/server.js";
import { allowedDomains, isAllowedEmail, type DomainError } from "./domains.ts";
import { frenchEmail } from "./emailCopy.ts";

/**
 * Every email of the site leaves through here, with the arguments of the Resend component's `sendEmail`. It
 * rewrites the emails of Convex Auth in French, then hands them to Resend. Without a Resend key (a development
 * backend), the email is kept in `devOutbox` instead: read the link there with `convex data devOutbox`.
 *
 * It refuses to send anything while `SITE_URL` is not set: the links of the emails would lead nowhere. It also
 * refuses an address outside the school domains. Convex Auth calls it inside the mutation that asked for the
 * email, so the refusal undoes that mutation: a sign-up with another address creates nothing and emails nobody.
 */
export const deliver = internalMutation({
  // Same shape as the component's `sendEmail`, so that Convex Auth accepts this function in its place. The site
  // only sends text emails to one address: the other fields are accepted and ignored.
  args: {
    options: v.object({
      apiKey: v.string(),
      testMode: v.boolean(),
      initialBackoffMs: v.number(),
      retryAttempts: v.number(),
      onEmailEvent: v.optional(v.any()),
    }),
    from: v.string(),
    to: v.array(v.string()),
    cc: v.optional(v.array(v.string())),
    bcc: v.optional(v.array(v.string())),
    subject: v.optional(v.string()),
    html: v.optional(v.string()),
    text: v.optional(v.string()),
    template: v.optional(v.any()),
    replyTo: v.optional(v.array(v.string())),
    headers: v.optional(v.array(v.object({ name: v.string(), value: v.string() }))),
    idempotencyKey: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (ctx, args): Promise<string> => {
    if ((env.SITE_URL ?? "") === "") throw new ConvexError<SiteError>({ code: "siteUrlMissing" });
    const domains = allowedDomains();
    if (!args.to.every((address) => isAllowedEmail(address, domains))) {
      throw new ConvexError<DomainError>({ code: "domainNotAllowed" });
    }
    const original = { subject: args.subject ?? "", text: args.text ?? "" };
    const email = frenchEmail(original);
    if (args.options.apiKey === "") {
      console.warn("No RESEND_API_KEY: the email is kept in devOutbox, not sent.");
      return await ctx.db.insert("devOutbox", { to: args.to, ...email });
    }
    // An email this code does not know leaves exactly as the library wrote it, with every field.
    if (email === original) return await ctx.runMutation(components.resend.lib.sendEmail, args);
    return await ctx.runMutation(components.resend.lib.sendEmail, {
      options: args.options,
      from: args.from,
      to: args.to,
      subject: email.subject,
      text: email.text,
    });
  },
});

/** Data of the `ConvexError` thrown when the deployment does not know the address of the site. */
export type SiteError = { code: "siteUrlMissing" };

/** Who the emails come from, from the variables of the deployment. */
export function sender(): string {
  return `${env.SENDER_NAME ?? "Réservations"} <${env.SENDER_EMAIL ?? "reservations@localhost"}>`;
}

/** The address of the site without a trailing slash, where the links of the emails land; `null` while unset. */
export function siteUrl(): string | null {
  const url = env.SITE_URL ?? "";
  return url === "" ? null : url.replace(/\/+$/u, "");
}

/** One of the site's own emails, in plain text, to one address. */
export const siteEmail = v.object({ to: v.string(), subject: v.string(), text: v.string() });

/**
 * Sends one of the site's own emails (a notification), after the mutation that asked for it: scheduled by
 * `notify`, so that the mutation stays one transaction and nothing leaves when it fails. Same rules as `deliver`,
 * except that a refusal drops the email with a line in the logs instead of throwing: the booking that caused it
 * stands either way.
 */
export const send = internalMutation({
  args: siteEmail,
  returns: v.null(),
  handler: async (ctx, email): Promise<null> => {
    if (siteUrl() === null) {
      console.warn(`SITE_URL is unset: the email « ${email.subject} » is dropped.`);
      return null;
    }
    if (!isAllowedEmail(email.to, allowedDomains())) {
      console.warn(
        `${email.to} is outside ALLOWED_EMAIL_DOMAINS: the email « ${email.subject} » is dropped.`,
      );
      return null;
    }
    const apiKey = env.RESEND_API_KEY ?? "";
    if (apiKey === "") {
      await ctx.db.insert("devOutbox", {
        to: [email.to],
        subject: email.subject,
        text: email.text,
      });
      return null;
    }
    await ctx.runMutation(components.resend.lib.sendEmail, {
      options: { apiKey, testMode: false, initialBackoffMs: 30_000, retryAttempts: 5 },
      from: sender(),
      to: [email.to],
      subject: email.subject,
      text: email.text,
    });
    return null;
  },
});

/** Schedules `send` to run once the calling mutation has committed. */
export async function notify(
  ctx: MutationCtx,
  email: { to: string; subject: string; text: string },
): Promise<void> {
  await ctx.scheduler.runAfter(0, internal.email.send, email);
}

/**
 * The last email kept for `to` on a backend without a Resend key, for the E2E tests: `convex run email:lastKept`.
 * `containing`: the last one whose text holds it, such as the path of a link.
 */
export const lastKept = internalQuery({
  args: { to: v.string(), containing: v.optional(v.string()) },
  returns: v.union(v.object({ subject: v.string(), text: v.string() }), v.null()),
  handler: async (ctx, { to, containing = "" }) => {
    const kept = await ctx.db.query("devOutbox").order("desc").take(50);
    const email = kept.find(
      (candidate) => candidate.to.includes(to) && candidate.text.includes(containing),
    );
    return email === undefined ? null : { subject: email.subject, text: email.text };
  },
});
