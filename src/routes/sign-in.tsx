import { useSignInWithEmailPassword } from "@convex-dev/auth/methods/email-password/react";
import { api } from "@convex/_generated/api";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { meQuery } from "@/features/session/me";
import { RedirectSearch } from "@/features/session/redirect";
import { SignInForm } from "@/features/session/SignInForm";
import { loadPurpose, SignInPurpose } from "@/features/session/SignInPurpose";
import { PagePending } from "@/features/shell/PagePending";
import { Page } from "@/ui/layout/Page";

export const Route = createFileRoute("/sign-in")({
  validateSearch: RedirectSearch,
  loaderDeps: ({ search }) => ({ redirect: search.redirect }),
  loader: ({ context, deps }) => loadPurpose(context.queryClient, deps.redirect),
  pendingComponent: PagePending,
  component: SignInPage,
});

function SignInPage() {
  const { data: me } = useSuspenseQuery(meQuery);
  const { redirect } = Route.useSearch();
  // Also what happens right after a sign-in: the account arrives through the live query. Back to the page that
  // asked to sign in, which `href` names and which wins over `to`, or to the home page.
  if (me !== null)
    return <Navigate to="/" {...(redirect === undefined ? {} : { href: redirect })} />;
  return <SignIn redirect={redirect} />;
}

function SignIn({ redirect }: { redirect: string | undefined }) {
  const { signIn } = useSignInWithEmailPassword(api.auth);
  return (
    <Page
      title={
        <FormattedMessage
          id="session.signIn.title"
          defaultMessage="Connexion"
          description="titre de la page de connexion"
        />
      }
    >
      <SignInPurpose target={redirect} action="signIn" />
      <SignInForm
        redirect={redirect}
        onSubmit={async (credentials) => {
          const result = await signIn(credentials);
          return result.status === "error" ? result.userError : null;
        }}
      />
    </Page>
  );
}
