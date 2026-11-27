import { defineMessage, type IntlShape } from "react-intl";

import { formatList } from "@/intl/lists";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

const emailRequired = defineMessage({
  id: "session.form.email.required",
  defaultMessage: "Indiquez votre adresse e-mail.",
  description: "champ adresse e-mail laissé vide",
});
const emailInvalid = defineMessage({
  id: "session.form.email.invalid",
  defaultMessage: "Vérifiez votre adresse e-mail (ex. prenom.nom@exemple.fr).",
  description: "adresse e-mail mal formée",
});
const emailDomain = defineMessage<{ domains: string }>({
  id: "session.form.email.domain",
  defaultMessage:
    "Utilisez votre adresse de l'établissement ({domains}). Les autres adresses ne peuvent pas créer de compte.",
  description:
    "création de compte avec une adresse hors des domaines de l'établissement ; {domains} : « @a, @b »",
});
const passwordRequired = defineMessage({
  id: "session.form.password.required",
  defaultMessage: "Indiquez votre mot de passe.",
  description: "champ mot de passe laissé vide",
});
const passwordTooShort = defineMessage<{ length: number }>({
  id: "session.form.password.tooShort",
  defaultMessage: "Choisissez un mot de passe d''au moins {length, number} caractères.",
  description: "nouveau mot de passe trop court",
});

/** Message for an address, or `undefined` when it can be sent. `domains`: the only ones accepted, when given. */
export function emailProblem(
  intl: IntlShape,
  value: string,
  domains?: readonly string[],
): string | undefined {
  const email = value.trim();
  if (email === "") return intl.formatMessage(emailRequired);
  if (!EMAIL.test(email)) return intl.formatMessage(emailInvalid);
  if (domains === undefined || domains.length === 0) return undefined;
  const domain = email.slice(email.lastIndexOf("@") + 1).toLowerCase();
  if (domains.includes(domain)) return undefined;
  return intl.formatMessage(emailDomain, {
    domains: formatList(
      domains.map((allowed) => `@${allowed}`),
      "disjunction",
    ),
  });
}

/** Message for a password, or `undefined`. `minimumLength`: for a new password only. */
export function passwordProblem(
  intl: IntlShape,
  value: string,
  minimumLength?: number,
): string | undefined {
  if (value === "") return intl.formatMessage(passwordRequired);
  if (minimumLength !== undefined && value.length < minimumLength) {
    return intl.formatMessage(passwordTooShort, { length: minimumLength });
  }
  return undefined;
}
