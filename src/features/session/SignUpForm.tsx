import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/email-password";
import { Link } from "@tanstack/react-router";
import { FormattedMessage, useIntl } from "react-intl";

import { authErrorField, authErrorMessage, type AuthError } from "@/features/session/auth-errors";
import { emailProblem, passwordProblem } from "@/features/session/credentials-rules";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/session/AuthForm.module.css";

interface SignUpFormProps {
  /** The page to come back to once signed in, carried over by the links to the other account pages. */
  redirect: string | undefined;
  /** Domains whose addresses may hold an account; empty: the form does not check. */
  domains: readonly string[];
  /** Creates the account; resolves to the refusal, or to `null` once the email is on its way. */
  onSubmit: (credentials: { email: string; password: string }) => Promise<AuthError | null>;
}

export function SignUpForm({ redirect, domains, onSubmit }: SignUpFormProps) {
  const intl = useIntl();
  const form = useAppForm({
    defaultValues: { email: "", password: "" },
    validators: {
      onDynamic: ({ value }) => {
        const email = emailProblem(intl, value.email, domains);
        const password = passwordProblem(intl, value.password, DEFAULT_MIN_PASSWORD_LENGTH);
        if (email === undefined && password === undefined) return undefined;
        return { fields: { email, password } };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const refusal = await onSubmit({ email: value.email.trim(), password: value.password });
      if (refusal === null) return;
      const field = authErrorField(refusal);
      const message = authErrorMessage(intl, refusal);
      if (field === null) setFormError(formApi, message);
      else setServerErrors(formApi, { [field]: message });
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
            description={
              <FormattedMessage
                id="session.signUp.email.help"
                defaultMessage="Votre adresse de l'établissement. Un lien y sera envoyé pour activer le compte."
                description="aide sous le champ adresse e-mail de la création de compte"
              />
            }
          />
        )}
      </form.AppField>
      <form.AppField name="password">
        {(field) => (
          <field.PasswordField
            autoComplete="new-password"
            enterKeyHint="go"
            label={
              <FormattedMessage
                id="session.form.newPassword.label"
                defaultMessage="Mot de passe"
                description="libellé du champ où l'on choisit un mot de passe"
              />
            }
            description={
              <FormattedMessage
                id="session.form.newPassword.help"
                defaultMessage="Au moins {length, number} caractères."
                description="aide sous le champ où l'on choisit un mot de passe"
                values={{ length: DEFAULT_MIN_PASSWORD_LENGTH }}
              />
            }
          />
        )}
      </form.AppField>
      <form.FormAlert />
      <Actions>
        <form.SubmitButton>
          <FormattedMessage
            id="session.signUp.submit"
            defaultMessage="Créer mon compte"
            description="bouton du formulaire de création de compte"
          />
        </form.SubmitButton>
      </Actions>
      <p className={styles["links"]}>
        <Link to="/sign-in" search={{ redirect }}>
          <FormattedMessage
            id="session.signUp.toSignIn"
            defaultMessage="J'ai déjà un compte"
            description="lien de la création de compte vers la connexion"
          />
        </Link>
      </p>
    </Form>
  );
}
