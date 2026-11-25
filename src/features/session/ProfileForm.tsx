import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import type { Me } from "@/features/session/me";
import { refusalData } from "@/refusal";
import { showToast } from "@/ui/feedback/toast";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/session/AuthForm.module.css";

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
const saved = defineMessage({
  id: "me.profile.saved",
  defaultMessage: "Profil enregistré.",
  description: "confirmation après l'enregistrement du profil",
});
const nameRefused = defineMessage<{ max: number }>({
  id: "me.profile.name.refused",
  defaultMessage: "Indiquez vos nom et prénom, en {max, number} caractères au plus.",
  description: "profil refusé par le serveur : nom vide ou trop long",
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
  onSubmit: (profile: { name: string; className: string }) => Promise<unknown>;
}

/** Name and class of the account, as its bookings copy them. */
export function ProfileForm({ me, onSubmit }: ProfileFormProps) {
  const intl = useIntl();
  const form = useAppForm({
    defaultValues: { name: me.name, className: me.className ?? "" },
    validators: {
      onDynamic: ({ value }) => {
        const fields: { name?: string; className?: string } = {};
        if (value.name.trim() === "") fields.name = intl.formatMessage(nameRequired);
        else if (value.name.trim().length > NAME_MAX_LENGTH) {
          fields.name = intl.formatMessage(tooLong, { max: NAME_MAX_LENGTH });
        }
        if (value.className.trim().length > CLASS_MAX_LENGTH) {
          fields.className = intl.formatMessage(tooLong, { max: CLASS_MAX_LENGTH });
        }
        return Object.keys(fields).length === 0 ? undefined : { fields };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      try {
        await onSubmit({ name: value.name.trim(), className: value.className.trim() });
        showToast(intl.formatMessage(saved));
      } catch (error) {
        const refusal = refusalData(error);
        if (refusal?.["code"] === "invalidProfile" && refusal["field"] === "name") {
          setServerErrors(formApi, {
            name: intl.formatMessage(nameRefused, { max: NAME_MAX_LENGTH }),
          });
        } else if (refusal?.["code"] === "invalidProfile" && refusal["field"] === "className") {
          setServerErrors(formApi, {
            className: intl.formatMessage(tooLong, { max: CLASS_MAX_LENGTH }),
          });
        } else {
          setFormError(
            formApi,
            intl.formatMessage(refusal?.["code"] === "unauthenticated" ? signedOut : failed),
          );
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
            label={
              <FormattedMessage
                id="me.profile.name.label"
                defaultMessage="Nom et prénom"
                description="profil : libellé du champ nom"
              />
            }
          />
        )}
      </form.AppField>
      <form.AppField name="className">
        {(field) => (
          <field.TextField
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
      <form.SubmitButton>
        <FormattedMessage
          id="me.profile.submit"
          defaultMessage="Enregistrer"
          description="bouton du formulaire de profil"
        />
      </form.SubmitButton>
    </Form>
  );
}
