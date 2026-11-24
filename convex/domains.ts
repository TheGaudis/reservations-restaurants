import { env } from "./_generated/server.js";

/** Data of the `ConvexError` thrown for an address outside the school domains. */
export type DomainError = { code: "domainNotAllowed" };

/**
 * Domains whose addresses may hold an account, from the `ALLOWED_EMAIL_DOMAINS` variable of the deployment
 * (comma-separated). Unset, nobody signs up or signs in: an open sign-up must be a decision, not an oversight.
 */
export function allowedDomains(): string[] {
  return (env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((domain) => domain.trim().toLowerCase())
    .filter((domain) => domain !== "");
}

export function isAllowedEmail(email: string, domains: readonly string[]): boolean {
  const at = email.lastIndexOf("@");
  return at > 0 && domains.includes(email.slice(at + 1).toLowerCase());
}
