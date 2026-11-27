import { useConvexMutation } from "@convex-dev/react-query";
import { api } from "@convex/_generated/api";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FormattedMessage } from "react-intl";

import { parisDate } from "@/domain/paris";
import { loadMyBookings } from "@/features/booking/bookings-query";
import { BookingsError } from "@/features/booking/BookingsError";
import { PastBookings } from "@/features/booking/PastBookings";
import { useMyBookings } from "@/features/booking/use-my-bookings";
import type { Me } from "@/features/session/me";
import { ProfileForm } from "@/features/session/ProfileForm";
import { RequireRole } from "@/features/session/RequireRole";
import { useSession } from "@/features/session/session-context";
import { Button } from "@/ui/button/Button";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Note } from "@/ui/feedback/Alert";
import { Skeleton } from "@/ui/feedback/Skeleton";
import { Actions } from "@/ui/layout/Actions";
import { Page } from "@/ui/layout/Page";

import styles from "@/routes/-me.module.css";

// The loader fixes « today »: which bookings are past. Those to come are on the home page.
export const Route = createFileRoute("/me")({
  loader: async ({ context }) => {
    const today = parisDate(Date.now());
    await loadMyBookings(context.queryClient);
    return { today };
  },
  component: AccountPage,
});

function AccountPage() {
  return <RequireRole atLeast="user">{(me) => <Account me={me} />}</RequireRole>;
}

function Account({ me }: { me: Me }) {
  const session = useSession();
  const { today } = Route.useLoaderData();
  const { bookings, failed, retry } = useMyBookings();
  const updateProfile = useMutation({ mutationFn: useConvexMutation(api.users.updateProfile) });
  const navigate = Route.useNavigate();
  // To the home page: left on this page, the guard would send the visitor to sign in again.
  const signOut = useMutation({
    mutationFn: session.signOut,
    onSuccess: () => navigate({ to: "/" }),
  });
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
      <section className={styles["section"]} aria-labelledby="bookings-title">
        <h2 id="bookings-title" className={styles["heading"]}>
          <FormattedMessage
            id="me.bookings.title"
            defaultMessage="Mes réservations"
            description="titre de la partie réservations de la page du compte"
          />
        </h2>
        <div className={styles["upcoming"]}>
          <p>
            <FormattedMessage
              id="me.bookings.upcoming"
              defaultMessage="Vos réservations à venir sont sur la page d'accueil."
              description="phrase de la page du compte qui dit où se trouvent les réservations à venir"
            />
          </p>
          <ButtonLink to="/" size="small">
            <FormattedMessage
              id="me.bookings.upcoming.link"
              defaultMessage="Voir mes réservations à venir"
              description="lien de la page du compte vers l'accueil, qui liste les réservations à venir"
            />
          </ButtonLink>
        </div>
        <h3 className={`kicker ${styles["subtitle"]}`}>
          <FormattedMessage
            id="me.bookings.others"
            defaultMessage="Passées et annulées"
            description="titre de la liste des réservations passées ou annulées du compte"
          />
        </h3>
        {bookings === undefined ? (
          failed ? (
            <BookingsError onRetry={retry} />
          ) : (
            <Skeleton width="60%" />
          )
        ) : (
          <PastBookings bookings={bookings} today={today} />
        )}
      </section>
      <section className={styles["section"]} aria-labelledby="profile-title">
        <h2 id="profile-title" className={styles["heading"]}>
          <FormattedMessage
            id="me.profile.title"
            defaultMessage="Profil"
            description="titre de la partie profil de la page du compte"
          />
        </h2>
        {me.name === "" || me.tier === null ? (
          <Note tone="warning">
            <FormattedMessage
              id="me.profile.incomplete"
              defaultMessage="Indiquez vos nom et prénom, et si vous êtes élève ou personnel : votre nom figurera sur vos réservations, et votre place sera comptée à votre tarif."
              description="invitation à compléter le profil d'un compte qui n'a pas encore de nom ou de tarif"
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
        <Actions>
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
        </Actions>
      </section>
    </Page>
  );
}
