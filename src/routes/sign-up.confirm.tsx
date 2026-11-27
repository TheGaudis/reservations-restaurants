import { useCompleteSignUpWithEmailPassword } from "@convex-dev/auth/methods/email-password/react";
import { api } from "@convex/_generated/api";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { authErrorMessage } from "@/features/session/auth-errors";
import { useReturnTarget } from "@/features/session/use-return-target";
import { PagePending } from "@/features/shell/PagePending";
import { Alert } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

// Landing page of the link in the sign-up email.
export const Route = createFileRoute("/sign-up/confirm")({
  validateSearch: v.object({ code: v.fallback(v.string(), "") }),
  component: ConfirmSignUpPage,
});

function ConfirmSignUpPage() {
  const intl = useIntl();
  const { code } = Route.useSearch();
  const state = useCompleteSignUpWithEmailPassword(api.auth, { emailCode: code });
  const target = useReturnTarget("signUp", state.status === "complete");
  if (state.status === "loading") return <PagePending />;
  // Signed in: back to the page that asked for an account, or to the profile, the next thing to fill.
  if (state.status === "complete")
    return <Navigate to="/me" replace {...(target === undefined ? {} : { href: target })} />;
  return (
    <Page
      title={
        <FormattedMessage
          id="session.signUp.confirm.failed"
          defaultMessage="Le compte n'a pas pu être activé"
          description="titre de la page d'activation du compte quand le lien est refusé"
        />
      }
    >
      <Alert live="alert">{authErrorMessage(intl, state.userError)}</Alert>
      <p>
        <Link to="/sign-up" search={{ redirect: target }} className="tap-area">
          <FormattedMessage
            id="session.signUp.confirm.restart"
            defaultMessage="Recommencer la création du compte"
            description="lien de la page d'activation en échec vers la création de compte"
          />
        </Link>
      </p>
    </Page>
  );
}
