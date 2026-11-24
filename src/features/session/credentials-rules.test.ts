import { expect, it } from "vitest";

import { emailProblem, passwordProblem } from "@/features/session/credentials-rules";
import { intl } from "@/intl/intl";

const DOMAINS = ["lycee.example", "ac.example"];

it.each([
  ["", undefined, "Indiquez votre adresse e-mail."],
  ["   ", undefined, "Indiquez votre adresse e-mail."],
  ["camille", undefined, "Vérifiez votre adresse e-mail (ex. prenom.nom@exemple.fr)."],
  ["camille@lycee", undefined, "Vérifiez votre adresse e-mail (ex. prenom.nom@exemple.fr)."],
  ["camille@elsewhere.example", undefined, undefined],
  [" camille@lycee.example ", DOMAINS, undefined],
  ["camille@AC.example", DOMAINS, undefined],
  [
    "camille@elsewhere.example",
    DOMAINS,
    "Utilisez votre adresse de l'établissement (@lycee.example ou @ac.example). Les autres adresses ne peuvent pas créer de compte.",
  ],
  ["camille@elsewhere.example", [], undefined],
])("emailProblem(%j, %j) is %j", (value, domains, expected) => {
  expect(emailProblem(intl, value, domains)).toBe(expected);
});

it.each([
  ["", undefined, "Indiquez votre mot de passe."],
  ["short", undefined, undefined],
  ["short", 12, "Choisissez un mot de passe d'au moins 12 caractères."],
  ["long enough password", 12, undefined],
])("passwordProblem(%j, %j) is %j", (value, minimumLength, expected) => {
  expect(passwordProblem(intl, value, minimumLength)).toBe(expected);
});
