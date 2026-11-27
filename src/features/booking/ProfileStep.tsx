import type { ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { Me, Tier } from "@/features/session/me";
import {
  nameLabel,
  profileProblems,
  profileRefusal,
  tierLegend,
  tierOptions,
} from "@/features/session/profile-fields";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/booking/MenuBooking.module.css";

const profileFailed = defineMessage({
  id: "booking.profile.failed",
  defaultMessage:
    "Votre profil n'a pas pu être enregistré. Vérifiez votre connexion, puis réessayez.",
  description:
    "échec de l'enregistrement du nom ou du tarif demandés avant une première réservation",
});

interface ProfileStepProps {
  /** The sentence above the fields. */
  intro: ReactNode;
  me: Me;
  onSave: (profile: { name: string; className: string; tier: Tier }) => Promise<unknown>;
}

/**
 * Before a first booking or order: the name and the tier the profile lacks, saved to the profile by their own
 * button (`users.updateProfile` takes both). The booking button follows once the account has them.
 */
export function ProfileStep({ intro, me, onSave }: ProfileStepProps) {
  const intl = useIntl();
  const className = me.className ?? "";
  const form = useAppForm({
    defaultValues: { name: me.name, tier: me.tier },
    validators: {
      onDynamic: ({ value }) => {
        const fields = profileProblems(intl, { ...value, className });
        return Object.keys(fields).length === 0 ? undefined : { fields };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      // Checked by the validator.
      if (value.tier === null) return;
      try {
        await onSave({ name: value.name.trim(), className, tier: value.tier });
      } catch (error) {
        const refused = profileRefusal(intl, error);
        if (refused?.field === "name") setServerErrors(formApi, { name: refused.message });
        else setFormError(formApi, intl.formatMessage(profileFailed));
      }
    },
  });
  return (
    <Form form={form} className={styles["block"]}>
      <p className={styles["intro"]}>{intro}</p>
      {me.name === "" ? (
        <form.AppField name="name">
          {(field) => (
            <field.TextField
              autoComplete="name"
              enterKeyHint="done"
              label={<FormattedMessage {...nameLabel} />}
            />
          )}
        </form.AppField>
      ) : null}
      {me.tier === null ? (
        <form.AppField name="tier">
          {(field) => (
            <field.SegmentedRadio
              legend={<FormattedMessage {...tierLegend} />}
              options={tierOptions}
            />
          )}
        </form.AppField>
      ) : null}
      <form.FormAlert />
      <Actions>
        <form.SubmitButton>
          <FormattedMessage
            id="booking.profile.submit"
            defaultMessage="Continuer"
            description="bouton qui enregistre le nom ou le tarif demandés avant une première réservation"
          />
        </form.SubmitButton>
      </Actions>
    </Form>
  );
}
