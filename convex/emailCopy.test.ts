import { describe, expect, it } from "vitest";

import { frenchEmail } from "./emailCopy.ts";

// The text of a link email, as `challengeEmailText` of Convex Auth 2.0.0 writes it.
function libraryText(intro: string, link: string, lifetime: string): string {
  return (
    `${intro}\n\n${link}\n\n` +
    `The link stops working after ${lifetime}, and works only in the browser you started from.\n\n` +
    "If you did not request this email, you can safely ignore it."
  );
}

describe("frenchEmail", () => {
  it.each([
    ["Validate your email address", "1 hour", "Confirmez votre adresse e-mail", "valable 1 heure."],
    [
      "Validate your email address",
      "2 hours",
      "Confirmez votre adresse e-mail",
      "valable 2 heures.",
    ],
    [
      "Reset your password",
      "10 minutes",
      "Choisissez un nouveau mot de passe",
      "valable 10 minutes.",
    ],
    ["Reset your password", "1 minute", "Choisissez un nouveau mot de passe", "valable 1 minute."],
  ])("rewrites « %s » (%s) and keeps its link", (subject, lifetime, frenchSubject, validity) => {
    const link = "https://example.test/validate-email?code=abc_DEF-123";
    const email = frenchEmail({ subject, text: libraryText("Open this link:", link, lifetime) });
    expect(email.subject).toBe(frenchSubject);
    expect(email.text.split("\n\n")).toContain(link);
    expect(email.text).toContain(validity);
    expect(email.text).not.toMatch(/Open this link|stops working|safely ignore/u);
  });

  it("rewrites the notice of a changed password", () => {
    const email = frenchEmail({ subject: "Your password was changed", text: "The password…" });
    expect(email.subject).toBe("Votre mot de passe a été modifié");
    expect(email.text).toContain("vient d'être modifié");
  });

  it.each([
    ["an unknown subject", { subject: "Something new", text: "Hello" }],
    ["a known subject without a link", { subject: "Reset your password", text: "No link here" }],
    [
      "a known subject without a lifetime",
      { subject: "Reset your password", text: "Open:\n\nhttps://example.test/x?code=1\n\nBye" },
    ],
  ])("sends %s as it came", (_case, email) => {
    expect(frenchEmail(email)).toEqual(email);
  });
});
