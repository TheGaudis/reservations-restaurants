import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { Me, Tier } from "@/features/session/me";
import {
  nameLabel,
  profileProblems,
  profileRefusal,
  tierLegend,
  tierOptions,
  type ProfileValues,
} from "@/features/session/profile-fields";
import { refusalData } from "@/refusal";
import { showToast } from "@/ui/feedback/toast";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/session/AuthForm.module.css";

const saved = defineMessage({
  id: "me.profile.saved",
  defaultMessage: "Profil enregistré.",
  description: "confirmation après l'enregistrement du profil",
});
const signedOut = defineMessage({
  id: "me.profile.unauthenticated",
  defaultMessage: "Votre session a expiré. Reconnectez-vous, puis réessayez.",
  description: "profil refusé par le serveur : plus personne n'est connecté",
});
const failed = defineMessage({
  id: "me.profile.failed",
  defaultMessage: "Le profil n'a pas pu être enregistré. Vérifiez votre connexion, puis réessayez.",
  description: "échec de l'enregistrement du profil",
});

interface ProfileFormProps {
  me: Me;
  /** Saves the profile; rejects when the backend refuses or cannot be reached. */
  onSubmit: (profile: { name: string; className: string; tier: Tier }) => Promise<unknown>;
}

/** Name, class and tier of the account. Its bookings show the name and class; the tier prices its own seat. */
export function ProfileForm({ me, onSubmit }: ProfileFormProps) {
  const intl = useIntl();
  const defaultValues: ProfileValues = {
    name: me.name,
    className: me.className ?? "",
    tier: me.tier,
  };
  const form = useAppForm({
    defaultValues,
    validators: {
      onDynamic: ({ value }) => {
        const fields = profileProblems(intl, value);
        return Object.keys(fields).length === 0 ? undefined : { fields };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      // Checked by the validator.
      if (value.tier === null) return;
      try {
        await onSubmit({
          name: value.name.trim(),
          className: value.className.trim(),
          tier: value.tier,
        });
        showToast(intl.formatMessage(saved));
      } catch (error) {
        const refused = profileRefusal(intl, error);
        if (refused === null) {
          const signedOutNow = refusalData(error)?.["code"] === "unauthenticated";
          setFormError(formApi, intl.formatMessage(signedOutNow ? signedOut : failed));
        } else {
          setServerErrors(formApi, { [refused.field]: refused.message });
        }
      }
    },
  });
  return (
    <Form form={form} className={styles["form"]}>
      <form.AppField name="name">
        {(field) => (
          <field.TextField
            autoComplete="name"
            enterKeyHint="done"
            label={<FormattedMessage {...nameLabel} />}
          />
        )}
      </form.AppField>
      <form.AppField name="tier">
        {(field) => (
          <field.SegmentedRadio
            legend={<FormattedMessage {...tierLegend} />}
            options={tierOptions}
            description={
              <FormattedMessage
                id="me.profile.tier.help"
                defaultMessage="Votre propre place est comptée à ce tarif."
                description="profil : aide sous le choix élève ou personnel"
              />
            }
          />
        )}
      </form.AppField>
      <form.AppField name="className">
        {(field) => (
          <field.TextField
            enterKeyHint="done"
            label={
              <FormattedMessage
                id="me.profile.class.label"
                defaultMessage="Classe ou service"
                description="profil : libellé du champ classe (élèves) ou service (personnels)"
              />
            }
            description={
              <FormattedMessage
                id="me.profile.class.help"
                defaultMessage="Facultatif. Repris sur vos réservations."
                description="profil : aide sous le champ classe"
              />
            }
          />
        )}
      </form.AppField>
      <form.FormAlert />
      <Actions>
        <form.SubmitButton>
          <FormattedMessage
            id="me.profile.submit"
            defaultMessage="Enregistrer"
            description="bouton du formulaire de profil"
          />
        </form.SubmitButton>
      </Actions>
    </Form>
  );
}
