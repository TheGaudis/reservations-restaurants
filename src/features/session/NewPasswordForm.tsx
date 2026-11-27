import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/email-password";
import { FormattedMessage, useIntl } from "react-intl";

import { authErrorMessage, type AuthError } from "@/features/session/auth-errors";
import { passwordProblem } from "@/features/session/credentials-rules";
import { useAppForm } from "@/ui/form/app-form";
import { setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";
import { Actions } from "@/ui/layout/Actions";

import styles from "@/features/session/AuthForm.module.css";

interface NewPasswordFormProps {
  /** Sets the password; resolves to the refusal, or to `null` once it is set and the session open. */
  onSubmit: (newPassword: string) => Promise<AuthError | null>;
}

/** Second step of a password reset, on the page the emailed link opens. */
export function NewPasswordForm({ onSubmit }: NewPasswordFormProps) {
  const intl = useIntl();
  const form = useAppForm({
    defaultValues: { password: "" },
    validators: {
      onDynamic: ({ value }) => {
        const password = passwordProblem(intl, value.password, DEFAULT_MIN_PASSWORD_LENGTH);
        return password === undefined ? undefined : { fields: { password } };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const refusal = await onSubmit(value.password);
      if (refusal !== null) setServerErrors(formApi, { password: authErrorMessage(intl, refusal) });
    },
  });
  return (
    <Form form={form} className={styles["form"]}>
      <form.AppField name="password">
        {(field) => (
          <field.PasswordField
            autoComplete="new-password"
            enterKeyHint="go"
            label={
              <FormattedMessage
                id="session.reset.newPassword.label"
                defaultMessage="Nouveau mot de passe"
                description="libellé du champ nouveau mot de passe"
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
      <Actions>
        <form.SubmitButton>
          <FormattedMessage
            id="session.reset.confirm.submit"
            defaultMessage="Enregistrer et me connecter"
            description="bouton qui enregistre le nouveau mot de passe"
          />
        </form.SubmitButton>
      </Actions>
    </Form>
  );
}
