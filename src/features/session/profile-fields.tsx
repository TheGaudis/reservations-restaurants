import type { ReactNode } from "react";
import { defineMessage, FormattedMessage, type IntlShape } from "react-intl";

import type { Tier } from "@/features/session/me";
import { refusalData } from "@/refusal";

// The fields of the profile, asked on `/me` and, when missing, on the service page before a first booking.

const NAME_MAX_LENGTH = 80;
const CLASS_MAX_LENGTH = 40;

const nameRequired = defineMessage({
  id: "me.profile.name.required",
  defaultMessage: "Indiquez vos nom et prénom.",
  description: "profil : champ nom laissé vide",
});
const tooLong = defineMessage<{ max: number }>({
  id: "me.profile.tooLong",
  defaultMessage: "{max, number} caractères au plus.",
  description: "profil : nom ou classe trop long",
});
const tierRequired = defineMessage({
  id: "me.profile.tier.required",
  defaultMessage: "Indiquez si vous êtes élève ou personnel.",
  description: "profil : tarif pas encore choisi",
});
const nameRefused = defineMessage<{ max: number }>({
  id: "me.profile.name.refused",
  defaultMessage: "Indiquez vos nom et prénom, en {max, number} caractères au plus.",
  description: "profil refusé par le serveur : nom vide ou trop long",
});

/** What the profile fields hold; `tier` is `null` until the person picks one. */
export interface ProfileValues {
  name: string;
  className: string;
  tier: Tier | null;
}

export type ProfileProblems = Partial<Record<keyof ProfileValues, string>>;

/** One message per field that the backend would refuse, or that is still missing. The backend checks again. */
export function profileProblems(intl: IntlShape, value: ProfileValues): ProfileProblems {
  const fields: ProfileProblems = {};
  const name = value.name.trim();
  if (name === "") fields.name = intl.formatMessage(nameRequired);
  else if (name.length > NAME_MAX_LENGTH) {
    fields.name = intl.formatMessage(tooLong, { max: NAME_MAX_LENGTH });
  }
  if (value.className.trim().length > CLASS_MAX_LENGTH) {
    fields.className = intl.formatMessage(tooLong, { max: CLASS_MAX_LENGTH });
  }
  if (value.tier === null) fields.tier = intl.formatMessage(tierRequired);
  return fields;
}

/** The field and its message when `users.updateProfile` refused a value; `null` for any other failure. */
export function profileRefusal(
  intl: IntlShape,
  error: unknown,
): { field: "name" | "className"; message: string } | null {
  const refusal = refusalData(error);
  if (refusal?.["code"] !== "invalidProfile") return null;
  if (refusal["field"] === "name") {
    return { field: "name", message: intl.formatMessage(nameRefused, { max: NAME_MAX_LENGTH }) };
  }
  if (refusal["field"] === "className") {
    return {
      field: "className",
      message: intl.formatMessage(tooLong, { max: CLASS_MAX_LENGTH }),
    };
  }
  return null;
}

export const nameLabel = defineMessage({
  id: "me.profile.name.label",
  defaultMessage: "Nom et prénom",
  description: "profil : libellé du champ nom",
});

export const tierLegend = defineMessage({
  id: "me.profile.tier.label",
  defaultMessage: "Vous êtes",
  description: "profil : libellé du choix élève ou personnel, qui donne le prix de sa propre place",
});

/** The two tiers, as the options of `SegmentedRadio`. */
export const tierOptions = [
  {
    value: "student",
    label: (
      <FormattedMessage
        id="me.profile.tier.student"
        defaultMessage="Élève"
        description="profil : option du tarif élève"
      />
    ),
  },
  {
    value: "staff",
    label: (
      <FormattedMessage
        id="me.profile.tier.staff"
        defaultMessage="Personnel"
        description="profil : option du tarif personnel (enseignants et autres personnels du lycée)"
      />
    ),
  },
] as const satisfies ReadonlyArray<{ value: Tier; label: ReactNode }>;
