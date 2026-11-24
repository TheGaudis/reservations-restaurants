import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import type { Me } from "@/features/session/me";
import { ProfileForm } from "@/features/session/ProfileForm";
import { RequireRole } from "@/features/session/RequireRole";
import { useSession } from "@/features/session/session-context";
import { Button } from "@/ui/button/Button";
import { Note } from "@/ui/feedback/Alert";
import { Page } from "@/ui/layout/Page";

import styles from "@/routes/-me.module.css";

export const Route = createFileRoute("/me")({
  component: AccountPage,
});

function AccountPage() {
  return <RequireRole atLeast="user">{(me) => <Account me={me} />}</RequireRole>;
}

function Account({ me }: { me: Me }) {
  const session = useSession();
  const updateProfile = useMutation({ mutationFn: useConvexMutation(api.users.updateProfile) });
  const signOut = useMutation({ mutationFn: session.signOut });
  return (
    <Page
      title={
        <FormattedMessage
          id="me.title"
          defaultMessage="Mon compte"
          description="titre de la page des réservations et du profil du compte"
        />
      }
    >
      <section className={styles["section"]} aria-labelledby="profile-title">
        <h2 id="profile-title" className={styles["heading"]}>
          <FormattedMessage
            id="me.profile.title"
            defaultMessage="Profil"
            description="titre de la partie profil de la page du compte"
          />
        </h2>
        {me.name === "" ? (
          <Note tone="warning">
            <FormattedMessage
              id="me.profile.incomplete"
              defaultMessage="Indiquez vos nom et prénom : ils figureront sur vos réservations."
              description="invitation à compléter le profil d'un compte qui vient d'être créé"
            />
          </Note>
        ) : null}
        <ProfileForm me={me} onSubmit={(profile) => updateProfile.mutateAsync(profile)} />
      </section>
      <section className={styles["section"]} aria-labelledby="session-title">
        <h2 id="session-title" className={styles["heading"]}>
          <FormattedMessage
            id="me.session.title"
            defaultMessage="Connexion"
            description="titre de la partie connexion de la page du compte"
          />
        </h2>
        <p className={styles["text"]}>
          <FormattedMessage
            id="me.session.email"
            defaultMessage="Connecté avec {email}."
            description="adresse du compte connecté, sur la page du compte"
            values={{ email: me.email }}
          />
        </p>
        <div>
          <Button
            busy={signOut.isPending}
            onClick={() => {
              signOut.mutate();
            }}
          >
            <FormattedMessage
              id="me.session.signOut"
              defaultMessage="Se déconnecter"
              description="bouton de déconnexion de la page du compte"
            />
          </Button>
        </div>
      </section>
    </Page>
  );
}
