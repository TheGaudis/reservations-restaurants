import { ConvexError } from "convex/values";
import { expect, it } from "vitest";

import { authErrorField, authErrorMessage } from "@/features/session/auth-errors";
import { intl } from "@/intl/intl";

it.each([
  [{ error: "INVALID_CREDENTIALS" }, "Adresse ou mot de passe incorrect.", null],
  [{ error: "USER_NOT_FOUND" }, "Adresse ou mot de passe incorrect.", null],
  [
    { error: "RATE_LIMITED", retryAfterMs: 61_000 },
    "Trop de tentatives. Réessayez dans 2 minutes.",
    null,
  ],
  [
    { error: "RATE_LIMITED", retryAfterMs: 500 },
    "Trop de tentatives. Réessayez dans 1 minute.",
    null,
  ],
  [{ error: "EMAIL_TAKEN" }, "Un compte existe déjà pour cette adresse. Connectez-vous.", "email"],
  [{ error: "INVALID_EMAIL" }, "Vérifiez votre adresse e-mail.", "email"],
  [
    { error: "PASSWORD_TOO_SHORT", minimumLength: 12 },
    "Choisissez un mot de passe d'au moins 12 caractères.",
    "password",
  ],
  [
    { error: "PASSWORD_TOO_COMMON" },
    "Ce mot de passe est trop courant. Choisissez-en un autre.",
    "password",
  ],
  [
    { error: "INVALID_CHALLENGE" },
    "Ce lien n'est plus valable. Recommencez pour en recevoir un nouveau.",
    null,
  ],
  [
    { error: "OTHER_ERROR", cause: new ConvexError({ code: "domainNotAllowed" }) },
    "Seules les adresses de l'établissement peuvent se connecter.",
    null,
  ],
  [
    { error: "OTHER_ERROR", cause: new Error("network") },
    "La demande n'a pas abouti. Vérifiez votre connexion, puis réessayez.",
    null,
  ],
  [
    { error: "SOMETHING_NEW" },
    "La demande n'a pas abouti. Vérifiez votre connexion, puis réessayez.",
    null,
  ],
])("%j: « %s », field %s", (refusal, message, field) => {
  expect(authErrorMessage(intl, refusal)).toBe(message);
  expect(authErrorField(refusal)).toBe(field);
});
