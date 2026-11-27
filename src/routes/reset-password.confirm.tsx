import { useCompletePasswordRecovery } from "@convex-dev/auth/methods/email-password/react";
import { api } from "@convex/_generated/api";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { authErrorMessage } from "@/features/session/auth-errors";
import { NewPasswordForm } from "@/features/session/NewPasswordForm";
import { useReturnTarget } from "@/features/session/use-return-target";
import { PagePending } from "@/features/shell/PagePending";
import { Alert } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

// Landing page of the link in the password reset email.
export const Route = createFileRoute("/reset-password/confirm")({
  validateSearch: v.object({ code: v.fallback(v.string(), "") }),
  component: ConfirmResetPage,
});

function ConfirmResetPage() {
  const intl = useIntl();
  const { code } = Route.useSearch();
  const state = useCompletePasswordRecovery(api.auth, { emailCode: code });
  const target = useReturnTarget("passwordRecovery", state.status === "complete");
  if (state.status === "loading") return <PagePending />;
  if (state.status === "complete")
    return <Navigate to="/" replace {...(target === undefined ? {} : { href: target })} />;
  return (
    <Page
      title={
        <FormattedMessage
          id="session.reset.confirm.title"
          defaultMessage="Nouveau mot de passe"
          description="titre de la page où l'on choisit un nouveau mot de passe"
        />
      }
    >
      {state.status === "ready" ? (
        <NewPasswordForm
          onSubmit={async (newPassword) => {
            const result = await state.completePasswordRecovery({ newPassword });
            return result.status === "error" ? result.userError : null;
          }}
        />
      ) : (
        <>
          <Alert live="alert">{authErrorMessage(intl, state.userError)}</Alert>
          <p>
            <Link to="/reset-password" search={{ redirect: target }} className="tap-area">
              <FormattedMessage
                id="session.reset.confirm.restart"
                defaultMessage="Demander un nouveau lien"
                description="lien de la page de nouveau mot de passe en échec vers la demande"
              />
            </Link>
          </p>
        </>
      )}
    </Page>
  );
}
