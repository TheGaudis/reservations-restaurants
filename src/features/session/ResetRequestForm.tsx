import { Link } from "@tanstack/react-router";
import { FormattedMessage, useIntl } from "react-intl";

import { authErrorMessage, type AuthError } from "@/features/session/auth-errors";
import { emailProblem } from "@/features/session/credentials-rules";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/session/AuthForm.module.css";

interface ResetRequestFormProps {
  /** The page to come back to once signed in, carried over by the links to the other account pages. */
  redirect: string | undefined;
  /** Asks for the link; resolves to the refusal, or to `null` once the request is taken. */
  onSubmit: (email: string) => Promise<AuthError | null>;
}

/** First step of a password reset: the address the link goes to. */
export function ResetRequestForm({ redirect, onSubmit }: ResetRequestFormProps) {
  const intl = useIntl();
  const form = useAppForm({
    defaultValues: { email: "" },
    validators: {
      onDynamic: ({ value }) => {
        const email = emailProblem(intl, value.email);
        return email === undefined ? undefined : { fields: { email } };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const refusal = await onSubmit(value.email.trim());
      if (refusal !== null) setFormError(formApi, authErrorMessage(intl, refusal));
    },
  });
  return (
    <Form form={form} className={styles["form"]}>
      <form.AppField name="email">
        {(field) => (
          <field.TextField
            type="email"
            autoComplete="username"
            inputMode="email"
            spellCheck={false}
            enterKeyHint="send"
            label={
              <FormattedMessage
                id="session.form.email.label"
                defaultMessage="Adresse e-mail"
                description="libellé du champ adresse e-mail des formulaires de compte"
              />
            }
          />
        )}
      </form.AppField>
      <form.FormAlert />
      <Actions>
        <form.SubmitButton>
          <FormattedMessage
            id="session.reset.request.submit"
            defaultMessage="Recevoir le lien"
            description="bouton qui demande le lien de nouveau mot de passe"
          />
        </form.SubmitButton>
      </Actions>
      <p className={styles["links"]}>
        <Link to="/sign-in" search={{ redirect }}>
          <FormattedMessage
            id="session.reset.toSignIn"
            defaultMessage="Revenir à la connexion"
            description="lien de la demande de nouveau mot de passe vers la connexion"
          />
        </Link>
      </p>
    </Form>
  );
}
