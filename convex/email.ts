import { ConvexError, v } from "convex/values";

import { components } from "./_generated/api.js";
import { env, internalMutation, internalQuery } from "./_generated/server.js";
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

/** The last email kept for `to` on a backend without a Resend key, for the E2E tests: `convex run email:lastKept`. */
export const lastKept = internalQuery({
  args: { to: v.string() },
  returns: v.union(v.object({ subject: v.string(), text: v.string() }), v.null()),
  handler: async (ctx, { to }) => {
    const kept = await ctx.db.query("devOutbox").order("desc").take(50);
    const email = kept.find((candidate) => candidate.to.includes(to));
    return email === undefined ? null : { subject: email.subject, text: email.text };
  },
});
