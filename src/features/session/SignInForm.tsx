import { Link } from "@tanstack/react-router";
import { FormattedMessage, useIntl } from "react-intl";

import { authErrorMessage, type AuthError } from "@/features/session/auth-errors";
import { emailProblem, passwordProblem } from "@/features/session/credentials-rules";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/session/AuthForm.module.css";

interface SignInFormProps {
  /** The page to come back to once signed in, carried over by the links to the other account pages. */
  redirect: string | undefined;
  /** Signs in; resolves to the refusal, or to `null` once the session is open. */
  onSubmit: (credentials: { email: string; password: string }) => Promise<AuthError | null>;
}

export function SignInForm({ redirect, onSubmit }: SignInFormProps) {
  const intl = useIntl();
  const form = useAppForm({
    defaultValues: { email: "", password: "" },
    validators: {
      onDynamic: ({ value }) => {
        const email = emailProblem(intl, value.email);
        const password = passwordProblem(intl, value.password);
        if (email === undefined && password === undefined) return undefined;
        return { fields: { email, password } };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const refusal = await onSubmit({ email: value.email.trim(), password: value.password });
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
            enterKeyHint="next"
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
      <form.AppField name="password">
        {(field) => (
          <field.PasswordField
            autoComplete="current-password"
            enterKeyHint="go"
            label={
              <FormattedMessage
                id="session.form.password.label"
                defaultMessage="Mot de passe"
                description="libellé du champ mot de passe de la connexion"
              />
            }
          />
        )}
      </form.AppField>
      <form.FormAlert />
      <Actions>
        <form.SubmitButton
          pendingLabel={
            <FormattedMessage
              id="session.signIn.pending"
              defaultMessage="Connexion…"
              description="bouton de connexion pendant l'envoi"
            />
          }
        >
          <FormattedMessage
            id="session.signIn.submit"
            defaultMessage="Se connecter"
            description="bouton du formulaire de connexion"
          />
        </form.SubmitButton>
      </Actions>
      <p className={styles["links"]}>
        <Link to="/reset-password" search={{ redirect }}>
          <FormattedMessage
            id="session.signIn.forgot"
            defaultMessage="Mot de passe oublié"
            description="lien de la connexion vers la demande de nouveau mot de passe"
          />
        </Link>
        <Link to="/sign-up" search={{ redirect }}>
          <FormattedMessage
            id="session.signIn.toSignUp"
            defaultMessage="Créer un compte"
            description="lien de la connexion vers la création de compte"
          />
        </Link>
      </p>
    </Form>
  );
}
