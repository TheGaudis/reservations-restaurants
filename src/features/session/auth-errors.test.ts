import { ConvexError } from "convex/values";
import { expect, it } from "vitest";

import { authErrorField, authErrorMessage, recoveryRefusal } from "@/features/session/auth-errors";
import { intl } from "@/intl/intl";

it.each([
  [{ error: "INVALID_CREDENTIALS" }, "Adresse ou mot de passe incorrect.", null],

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

  [
    { error: "PASSWORD_TOO_SHORT", minimumLength: 12 },
    "Choisissez un mot de passe d'au moins 12 caractères.",
    "password",
  ],

  [
    { error: "MISSING_SECRET" },
    "Ce lien n'est plus valable, ou il a été ouvert dans un autre navigateur que celui de la demande. Ouvrez-le dans le navigateur où vous avez fait la demande, ou recommencez ici.",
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
])("%j: « %s », field %s", (refusal, message, field) => {
  expect(authErrorMessage(intl, refusal)).toBe(message);
  expect(authErrorField(refusal)).toBe(field);
});

it.each([
  [{ error: "EMAIL_NOT_FOUND" }, null],
  [
    { error: "RATE_LIMITED", retryAfterMs: 61_000 },
    { error: "RATE_LIMITED", retryAfterMs: 61_000 },
  ],
  [
    { error: "OTHER_ERROR", cause: new ConvexError({ code: "domainNotAllowed" }) },
    { error: "OTHER_ERROR", cause: new ConvexError({ code: "domainNotAllowed" }) },
  ],
])("a request of a new password refused with %j shows %j", (refusal, shown) => {
  expect(recoveryRefusal(refusal)).toEqual(shown);
});
