import { useStartPasswordRecovery } from "@convex-dev/auth/methods/email-password/react";
import { api } from "@convex/_generated/api";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FormattedMessage } from "react-intl";

import { ResetRequestForm } from "@/features/session/ResetRequestForm";
import { Alert } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/reset-password/")({
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { startPasswordRecovery } = useStartPasswordRecovery(api.auth);
  const [sent, setSent] = useState(false);
  return (
    <Page
      title={
        <FormattedMessage
          id="session.reset.title"
          defaultMessage="Mot de passe oublié"
          description="titre de la page de demande de nouveau mot de passe"
        />
      }
    >
      {sent ? (
        <Alert tone="warning" live="status">
          <b>
            <FormattedMessage
              id="session.checkInbox"
              defaultMessage="Vérifiez votre boîte de réception."
              description="début en gras du message affiché après l'envoi d'un lien par e-mail"
            />
          </b>{" "}
          <FormattedMessage
            id="session.reset.sent"
            defaultMessage="Si un compte existe pour cette adresse, un e-mail vient de lui être envoyé. Ouvrez le lien qu'il contient dans ce navigateur, sur cet appareil : il est valable 10 minutes."
            description="message affiché après une demande de nouveau mot de passe, sans dire si l'adresse a un compte"
          />
        </Alert>
      ) : (
        <ResetRequestForm
          onSubmit={async (email) => {
            const result = await startPasswordRecovery({ email });
            if (!result.success) return result.userError;
            setSent(true);
            return null;
          }}
        />
      )}
    </Page>
  );
}
