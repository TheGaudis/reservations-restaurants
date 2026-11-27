import { useSignUpWithEmailPassword } from "@convex-dev/auth/methods/email-password/react";
import { api } from "@convex/_generated/api";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useState } from "react";
import { FormattedMessage } from "react-intl";

import { meQuery } from "@/features/session/me";
import { RedirectSearch } from "@/features/session/redirect";
import { rememberReturnTarget } from "@/features/session/return-target";
import { loadPurpose, SignInPurpose } from "@/features/session/SignInPurpose";
import { SignUpForm } from "@/features/session/SignUpForm";
import { liveQuery } from "@/live-query";
import { Alert } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

const domainsQuery = liveQuery(api.users.signUpDomains, {});

export const Route = createFileRoute("/sign-up/")({
  validateSearch: RedirectSearch,
  loaderDeps: ({ search }) => ({ redirect: search.redirect }),
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(domainsQuery),
      loadPurpose(context.queryClient, deps.redirect),
    ]);
  },
  component: SignUpPage,
});

function SignUpPage() {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: domains } = useSuspenseQuery(domainsQuery);
  const { redirect } = Route.useSearch();
  const { signUp } = useSignUpWithEmailPassword(api.auth);
  // The address the link was sent to: the page then shows what to do next instead of the form.
  const [sentTo, setSentTo] = useState<string | null>(null);
  if (me !== null)
    return <Navigate to="/" {...(redirect === undefined ? {} : { href: redirect })} />;
  return (
    <Page
      title={
        <FormattedMessage
          id="session.signUp.title"
          defaultMessage="Créer un compte"
          description="titre de la page de création de compte"
        />
      }
    >
      {sentTo === null ? <SignInPurpose target={redirect} action="signUp" /> : null}
      {sentTo === null ? (
        <SignUpForm
          redirect={redirect}
          domains={domains}
          onSubmit={async (credentials) => {
            // The emailed link opens a page of its own: it finds the target in this browser.
            rememberReturnTarget("signUp", redirect);
            const result = await signUp(credentials);
            if (!result.success) return result.userError;
            setSentTo(credentials.email);
            return null;
          }}
        />
      ) : (
        <Alert tone="warning" live="status">
          <b>
            <FormattedMessage
              id="session.checkInbox"
              defaultMessage="Vérifiez votre boîte de réception."
              description="début en gras du message affiché après l'envoi d'un lien par e-mail"
            />
          </b>{" "}
          <FormattedMessage
            id="session.signUp.sent"
            defaultMessage="Un e-mail vient d'être envoyé à {email}. Ouvrez le lien qu'il contient dans ce navigateur, sur cet appareil, pour activer votre compte."
            description="message affiché après la création du compte, en attendant que le lien reçu par e-mail soit ouvert"
            values={{ email: sentTo }}
          />
        </Alert>
      )}
    </Page>
  );
}
