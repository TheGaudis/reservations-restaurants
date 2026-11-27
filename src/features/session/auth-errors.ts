import { ConvexError } from "convex/values";
import { defineMessage, type IntlShape } from "react-intl";

/** A refusal of Convex Auth, as its hooks report it: a code, and the details some codes carry. */
export interface AuthError {
  error: string;
  retryAfterMs?: number;
  minimumLength?: number;
  maximumLength?: number;
  cause?: unknown;
}

const invalidCredentials = defineMessage({
  id: "session.error.invalidCredentials",
  defaultMessage: "Adresse ou mot de passe incorrect.",
  description: "connexion refusée : adresse inconnue ou mauvais mot de passe, sans dire lequel",
});
const rateLimited = defineMessage<{ minutes: number }>({
  id: "session.error.rateLimited",
  defaultMessage:
    "Trop de tentatives. Réessayez dans {minutes, plural, one {# minute} other {# minutes}}.",
  description: "demande refusée parce que trop d'essais ont été faits ; le délai est en minutes",
});
const emailTaken = defineMessage({
  id: "session.error.emailTaken",
  defaultMessage: "Un compte existe déjà pour cette adresse. Connectez-vous.",
  description: "création de compte refusée : l'adresse a déjà un compte",
});
const invalidEmail = defineMessage({
  id: "session.error.invalidEmail",
  defaultMessage: "Vérifiez votre adresse e-mail.",
  description: "adresse e-mail mal formée",
});
const passwordTooShort = defineMessage<{ length: number }>({
  id: "session.error.passwordTooShort",
  defaultMessage: "Choisissez un mot de passe d''au moins {length, number} caractères.",
  description: "mot de passe trop court ; la longueur minimale vient du serveur",
});
const passwordTooLong = defineMessage<{ length: number }>({
  id: "session.error.passwordTooLong",
  defaultMessage: "Choisissez un mot de passe de {length, number} caractères au plus.",
  description: "mot de passe trop long ; la longueur maximale vient du serveur",
});
const passwordWhitespace = defineMessage({
  id: "session.error.passwordWhitespace",
  defaultMessage: "Le mot de passe ne peut ni commencer ni finir par un espace.",
  description: "mot de passe qui commence ou finit par un espace",
});
const passwordTooCommon = defineMessage({
  id: "session.error.passwordTooCommon",
  defaultMessage: "Ce mot de passe est trop courant. Choisissez-en un autre.",
  description: "mot de passe présent dans la liste des mots de passe les plus utilisés",
});
const domainNotAllowed = defineMessage({
  id: "session.error.domainNotAllowed",
  defaultMessage: "Seules les adresses de l'établissement peuvent se connecter.",
  description: "connexion refusée : l'adresse n'est pas dans un domaine de l'établissement",
});
const missingSecret = defineMessage({
  id: "session.error.missingSecret",
  defaultMessage:
    "Ce lien n'est plus valable, ou il a été ouvert dans un autre navigateur que celui de la demande. Ouvrez-le dans le navigateur où vous avez fait la demande, ou recommencez ici.",
  description:
    "lien reçu par e-mail refusé : un code faux ou expiré, ou un autre navigateur que celui de la demande, que la page ne distingue pas",
});
const invalidLink = defineMessage({
  id: "session.error.invalidLink",
  defaultMessage: "Ce lien n'est plus valable. Recommencez pour en recevoir un nouveau.",
  description: "lien reçu par e-mail expiré, déjà utilisé ou incorrect",
});
const unexpected = defineMessage({
  id: "session.error.unexpected",
  defaultMessage: "La demande n'a pas abouti. Vérifiez votre connexion, puis réessayez.",
  description:
    "erreur inattendue pendant une connexion, une création de compte ou un changement de mot de passe",
});

function isDomainRefusal(cause: unknown): boolean {
  if (!(cause instanceof ConvexError)) return false;
  const data: unknown = cause.data;
  return (
    typeof data === "object" && data !== null && "code" in data && data.code === "domainNotAllowed"
  );
}

/** The sentence to show for a refusal of Convex Auth. */
export function authErrorMessage(intl: IntlShape, refusal: AuthError): string {
  switch (refusal.error) {
    case "INVALID_CREDENTIALS":
    case "USER_NOT_FOUND":
    case "EMAIL_NOT_FOUND":
      return intl.formatMessage(invalidCredentials);
    case "RATE_LIMITED":
      return intl.formatMessage(rateLimited, {
        minutes: Math.max(1, Math.ceil((refusal.retryAfterMs ?? 0) / 60_000)),
      });
    case "EMAIL_TAKEN":
      return intl.formatMessage(emailTaken);
    case "INVALID_EMAIL":
      return intl.formatMessage(invalidEmail);
    case "PASSWORD_TOO_SHORT":
      return intl.formatMessage(passwordTooShort, { length: refusal.minimumLength ?? 0 });
    case "PASSWORD_TOO_LONG":
      return intl.formatMessage(passwordTooLong, { length: refusal.maximumLength ?? 0 });
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return intl.formatMessage(passwordWhitespace);
    case "PASSWORD_TOO_COMMON":
      return intl.formatMessage(passwordTooCommon);
    case "MISSING_SECRET":
      return intl.formatMessage(missingSecret);
    case "INCORRECT_CODE":
    case "INVALID_CHALLENGE":
    case "WRONG_USER":
      return intl.formatMessage(invalidLink);
    default:
      return intl.formatMessage(isDomainRefusal(refusal.cause) ? domainNotAllowed : unexpected);
  }
}

/**
 * The refusal to show for a request of a new password, or `null` when the page shows the link as sent. Convex Auth
 * answers `EMAIL_NOT_FOUND` for an address without an account and sends nothing; the page says the same as for one
 * with an account, so as not to tell which.
 */
export function recoveryRefusal(refusal: AuthError): AuthError | null {
  return refusal.error === "EMAIL_NOT_FOUND" ? null : refusal;
}

/** The field of a form a refusal is about, when it is about one. */
export function authErrorField(refusal: AuthError): "email" | "password" | null {
  if (refusal.error === "EMAIL_TAKEN" || refusal.error === "INVALID_EMAIL") return "email";
  if (refusal.error.startsWith("PASSWORD_")) return "password";
  return null;
}
